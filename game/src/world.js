// world.js — the match itself. One job: hold the state of the game and
// advance it (clock, possession, goals, restarts, stamina, particles).
// Rendering lives in render.js, AI decisions in ai.js, motion in physics.js.
import { PITCH, GOAL, MATCH, TEAMS, FORMATION, PLAYER, BALL } from './config.js';
import { clamp, dist, stepBall, clampToPitch, separatePlayers, goalScored, hitPost, bounceOffPost } from './physics.js';
import { decideOutfield, goalkeeperMove, nearestOutfieldTo } from './ai.js';

export function createWorld() {
  const world = {
    phase: 'title', // title | play | goal | halftime | fulltime | paused
    phaseTime: 0, // seconds spent in the current phase
    half: 1,
    clock: 0, // seconds played in the current half
    score: { home: 0, away: 0 },
    players: [],
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0 },
    owner: null, // the player dribbling the ball, or null while it is loose
    lastTouch: 'home',
    controlled: null, // the player the human drives
    shotCharge: 0,
    charging: false,
    message: '', // short label shown over the pitch ("Throw-in", "Corner", ...)
    messageTime: 0,
    goalScorer: null,
    crowdExcitement: 0.15,
    particles: [], // confetti
    shake: 0, // screen shake on a goal
    winner: null,
    stats: { passes: 0, shots: 0, tackles: 0 },
  };
  buildTeams(world);
  resetPositions(world, 'home');
  world.controlled = world.players.find((p) => p.team === 'home' && p.role === 'FW');
  return world;
}

function buildTeams(world) {
  for (const team of ['home', 'away']) {
    FORMATION.forEach((spot, i) => {
      world.players.push({
        team,
        role: spot.role,
        slot: i,
        num: spot.num,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        facingX: team === 'home' ? 1 : -1,
        facingY: 0,
        stamina: 100,
        pickupAt: -10, // earliest time this player may pick the ball up
        controlled: false,
      });
    });
  }
}

// Put everyone in formation; the team named kicks off from the centre.
export function resetPositions(world, kickingTeam) {
  for (const p of world.players) {
    const spot = FORMATION[p.slot];
    const attackRight = p.team === 'home';
    const fx = attackRight ? spot.fx : 1 - spot.fx;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + spot.fy * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.facingX = attackRight ? 1 : -1;
    p.facingY = 0;
    p.stamina = Math.max(p.stamina, 55);
  }
  // The kickoff taker stands on the ball, the other forward just behind.
  const taker = world.players.find((p) => p.team === kickingTeam && p.role === 'FW');
  taker.x = PITCH.x + PITCH.w / 2 - (kickingTeam === 'home' ? 26 : -26);
  taker.y = PITCH.y + PITCH.h / 2;
  taker.facingX = kickingTeam === 'home' ? 1 : -1;
  world.ball.x = PITCH.x + PITCH.w / 2;
  world.ball.y = PITCH.y + PITCH.h / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.owner = taker;
  world.lastTouch = kickingTeam;
  world.shotCharge = 0;
  world.charging = false;
}

export function startMatch(world) {
  world.phase = 'play';
  world.phaseTime = 0;
  world.half = 1;
  world.clock = 0;
  world.score = { home: 0, away: 0 };
  world.winner = null;
  world.stats = { passes: 0, shots: 0, tackles: 0 };
  resetPositions(world, 'home');
  switchControl(world, world.players.find((p) => p.team === 'home' && p.role === 'FW'));
}

export function switchControl(world, player) {
  if (world.controlled) world.controlled.controlled = false;
  world.controlled = player;
  if (player) player.controlled = true;
}

// Pick the home player best placed to receive the ball next.
function autoSwitch(world) {
  if (!world.owner || world.owner.team !== 'home') {
    // No home possession: control the home player nearest the ball.
    let best = null;
    let bestD = 1e9;
    for (const p of world.players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, world.ball.x, world.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) switchControl(world, best);
  }
}

// ---- passing and shooting -------------------------------------------------

function bestPassTarget(world, from, dirX, dirY) {
  let best = null;
  let bestScore = -1e9;
  for (const p of world.players) {
    if (p.team !== from.team || p === from) continue;
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * dirX + dy * dirY) / d; // 1 = straight at them
    // Prefer a well-aligned teammate, and prefer moving the ball forward.
    const forward = from.team === 'home' ? dx : -dx;
    const score = align * 2 + (forward > 0 ? 0.4 : -0.2) - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function doPass(world, from) {
  const dirX = from.facingX;
  const dirY = from.facingY;
  const target = bestPassTarget(world, from, dirX, dirY);
  if (!target) return false;
  // Lead the receiver: pass to where they will be, not where they are.
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.passSpeed, 380 + d * 0.55);
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.vz = 0;
  world.owner = null;
  world.lastTouch = from.team;
  world.stats.passes++;
  return true;
}

export function doShoot(world, from, charge, aimX, aimY) {
  const goalX = from.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  // Aim: at the mouse point when given, else at the far post with a little
  // spread from the player's movement keys. Shots always travel toward the
  // goal line; the aim only picks where along it.
  const tx = goalX;
  let ty = aimY !== null && aimY !== undefined ? aimY : cy + (from.facingY > 0 ? 34 : -34);
  ty = clamp(ty, cy - GOAL.halfWidth + 12, cy + GOAL.halfWidth - 12);
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const power = 0.35 + 0.65 * charge;
  const speed = (BALL.shotBaseSpeed + BALL.shotChargeSpeed * charge) * (0.55 + 0.45 * (from.stamina / 100));
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.vz = BALL.shotRise * charge * power + 40;
  world.owner = null;
  world.lastTouch = from.team;
  world.stats.shots++;
  from.pickupAt = -10;
  return true;
}

// ---- goals, restarts, clock -----------------------------------------------

function spawnConfetti(world, x, y) {
  const colors = ['#f59e0b', '#0d9488', '#f472b6', '#fbbf24', '#ffffff', '#34d399'];
  for (let i = 0; i < 160; i++) {
    world.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 420,
      vy: -Math.random() * 320 - 60,
      z: Math.random() * 60,
      color: colors[i % colors.length],
      size: 3 + Math.random() * 4,
      life: 1.6 + Math.random() * 1.2,
    });
  }
}

function onGoal(world, team) {
  world.score[team]++;
  world.phase = 'goal';
  world.phaseTime = 0;
  world.goalScorer = team;
  world.crowdExcitement = 1;
  world.shake = 9;
  const gx = team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(world, gx, PITCH.y + PITCH.h / 2);
  world.owner = null;
}

function restartAfterOut(world, kind, team) {
  // kind: 'throw' | 'goal-kick' | 'corner' — place the ball and hand it over.
  const cy = PITCH.y + PITCH.h / 2;
  if (kind === 'throw') {
    world.ball.x = clamp(world.ball.x, PITCH.x + 16, PITCH.x + PITCH.w - 16);
    world.ball.y = world.ball.y < cy ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
  } else if (kind === 'corner') {
    const attackRight = team === 'home';
    world.ball.x = attackRight ? PITCH.x + PITCH.w - 14 : PITCH.x + 14;
    world.ball.y = world.ball.y < cy ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
  } else {
    // goal kick: on the edge of the six-yard box, in front of the taker's own goal
    const attackRight = team === 'home';
    world.ball.x = attackRight ? PITCH.x + 70 : PITCH.x + PITCH.w - 70;
    world.ball.y = cy;
  }
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  const taker = nearestOutfieldTo(world, world.ball.x, world.ball.y, team);
  if (taker) {
    taker.x = world.ball.x + (team === 'home' ? -22 : 22);
    taker.y = clamp(world.ball.y, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    world.owner = taker;
    if (team === 'home') switchControl(world, taker);
  }
  world.message = kind === 'throw' ? 'Throw-in' : kind === 'corner' ? 'Corner' : 'Goal kick';
  world.messageTime = MATCH.outPause;
}

function checkOutOfBounds(world) {
  const b = world.ball;
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(b.y - cy) < GOAL.halfWidth;
  if (b.y <= PITCH.y || b.y >= PITCH.y + PITCH.h) {
    // Over a touchline: throw-in to the team that did not touch it last.
    const other = world.lastTouch === 'home' ? 'away' : 'home';
    restartAfterOut(world, 'throw', other);
    return true;
  }
  if ((b.x < PITCH.x || b.x > PITCH.x + PITCH.w) && !inMouth) {
    // Over a goal line but outside the mouth.
    const crossedRight = b.x > PITCH.x + PITCH.w;
    const attackRight = world.lastTouch === 'home';
    const wentOutAttackingSide = (crossedRight && attackRight) || (!crossedRight && !attackRight);
    if (wentOutAttackingSide) restartAfterOut(world, 'corner', world.lastTouch);
    else restartAfterOut(world, 'goal-kick', world.lastTouch === 'home' ? 'away' : 'home');
    return true;
  }
  return false;
}

// ---- the per-frame update ---------------------------------------------------

export function updateWorld(world, input, sounds, dt, now) {
  world.phaseTime += dt;
  world.crowdExcitement = Math.max(0.12, world.crowdExcitement - dt * 0.12);
  world.shake = Math.max(0, world.shake - dt * 22);
  if (world.messageTime > 0) world.messageTime -= dt;

  // Confetti always falls, whatever the phase.
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 300 * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0 && pt.y < 760);

  if (world.phase === 'title') {
    // Idle sway behind the title card: players hold formation, ball centred.
    return;
  }
  if (world.phase === 'paused') return;

  if (world.phase === 'goal') {
    if (world.phaseTime >= MATCH.goalPause) {
      resetPositions(world, world.goalScorer === 'home' ? 'away' : 'home');
      world.phase = 'play';
      world.phaseTime = 0;
      autoSwitch(world);
    }
    return;
  }
  if (world.phase === 'halftime') {
    if (world.phaseTime >= MATCH.halftimePause) {
      resetPositions(world, 'away');
      world.phase = 'play';
      world.phaseTime = 0;
      world.half = 2;
      world.clock = 0;
      autoSwitch(world);
    }
    return;
  }
  if (world.phase === 'fulltime') return;
  if (world.phase !== 'play') return;

  // --- the match clock ------------------------------------------------------
  world.clock += dt;
  if (world.clock >= MATCH.halfSeconds) {
    if (world.half === 1) {
      world.phase = 'halftime';
      world.phaseTime = 0;
      world.clock = MATCH.halfSeconds;
      sounds.whistle(2);
      return;
    }
    world.phase = 'fulltime';
    world.phaseTime = 0;
    world.clock = MATCH.halfSeconds;
    world.winner =
      world.score.home > world.score.away ? 'home'
      : world.score.away > world.score.home ? 'away'
      : 'draw';
    sounds.whistle(3);
    if (world.winner !== 'draw') world.crowdExcitement = 1;
    return;
  }

  // --- the human's player ----------------------------------------------------
  const me = world.controlled;
  if (me) {
    const axis = input.moveAxis();
    const wantSprint = input.held('sprint') && me.stamina > PLAYER.staminaSprintFloor;
    let speed = PLAYER.walkSpeed * (0.72 + 0.28 * (me.stamina / 100));
    if (wantSprint) speed *= PLAYER.sprintMultiplier;
    if (world.owner === me) speed *= PLAYER.dribbleFactor;
    me.vx = axis.x * speed;
    me.vy = axis.y * speed;
    if (axis.x !== 0 || axis.y !== 0) {
      me.facingX = axis.x;
      me.facingY = axis.y;
    }
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    if (wantSprint && (axis.x !== 0 || axis.y !== 0)) {
      me.stamina = Math.max(0, me.stamina - PLAYER.staminaDrain * dt);
    } else {
      me.stamina = Math.min(PLAYER.staminaMax, me.stamina + PLAYER.staminaRegen * dt);
    }

    if (world.owner === me) {
      // Charging a shot: hold K, release to strike.
      if (input.held('shoot')) {
        world.charging = true;
        world.shotCharge = Math.min(1, world.shotCharge + dt / 0.7);
      } else if (world.charging) {
        const aimX = input.mouse.clicked ? input.mouse.clickX : null;
        const aimY = input.mouse.clicked ? input.mouse.clickY : null;
        doShoot(world, me, world.shotCharge, aimX, aimY);
        sounds.kick(0.5 + world.shotCharge * 0.5);
        sounds.gasp();
        world.charging = false;
        world.shotCharge = 0;
        autoSwitch(world);
      } else if (input.wasPressed('pass')) {
        if (doPass(world, me)) {
          sounds.pass();
          autoSwitch(world);
        }
      } else if (input.mouse.clicked) {
        // Click with the ball: shoot toward the click.
        doShoot(world, me, 0.55, input.mouse.clickX, input.mouse.clickY);
        sounds.kick(0.8);
        sounds.gasp();
        autoSwitch(world);
      }
    } else {
      world.charging = false;
      world.shotCharge = 0;
    }
    clampToPitch(me);
  }

  // --- everyone else ---------------------------------------------------------
  for (const p of world.players) {
    if (p === me) continue;
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt * 0.7);
    if (p.role === 'GK') {
      goalkeeperMove(p, world.ball, dt);
    } else {
      const action = decideOutfield(world, p, dt);
      if (action === 'shoot' && world.owner === p) {
        doShoot(world, p, 0.45 + Math.random() * 0.4, null, null);
        sounds.kick(0.8);
      } else if (action === 'pass' && world.owner === p) {
        if (doPass(world, p)) sounds.pass();
      }
    }
    clampToPitch(p);
  }

  // Keep bodies apart.
  for (let i = 0; i < world.players.length; i++) {
    for (let j = i + 1; j < world.players.length; j++) {
      separatePlayers(world.players[i], world.players[j]);
    }
  }

  // --- the ball ---------------------------------------------------------------
  if (world.owner) {
    const o = world.owner;
    world.ball.x = o.x + o.facingX * 17;
    world.ball.y = o.y + o.facingY * 17;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    // A defender who gets right on top of the carrier wins it back.
    for (const p of world.players) {
      if (p.team === o.team || p === o) continue;
      if (dist(p.x, p.y, world.ball.x, world.ball.y) < PLAYER.tackleRadius && now - p.pickupAt > 0) {
        world.owner = p;
        world.lastTouch = p.team;
        world.stats.tackles++;
        if (p.team === 'home') switchControl(world, p);
        else autoSwitch(world);
        sounds.kick(0.25);
        break;
      }
    }
  } else {
    stepBall(world.ball, dt);
    // A goal?
    const scorer = goalScored(world.ball);
    if (scorer) {
      onGoal(world, scorer);
      sounds.cheer();
      sounds.whistle(1);
      return;
    }
    // Off a post?
    const post = hitPost(world.ball);
    if (post) {
      bounceOffPost(world.ball, post);
      sounds.post();
    }
    // A pickup?
    const speed = Math.hypot(world.ball.vx, world.ball.vy);
    for (const p of world.players) {
      if (now < p.pickupAt) continue;
      const r = p.role === 'GK' ? PLAYER.pickupRadius + 12 : PLAYER.pickupRadius;
      if (dist(p.x, p.y, world.ball.x, world.ball.y) < r && world.ball.z < 26 && speed < 760) {
        world.owner = p;
        world.lastTouch = p.team;
        p.pickupAt = now + PLAYER.pickupCooldown;
        if (p.team === 'home') switchControl(world, p);
        else autoSwitch(world);
        break;
      }
    }
    if (!world.owner) {
      // Out of play? (Only when the ball has slowed enough to judge fairly,
      // or it has clearly left the pitch.)
      const b = world.ball;
      if (
        b.y <= PITCH.y - 4 || b.y >= PITCH.y + PITCH.h + 4 ||
        b.x < PITCH.x - 4 || b.x > PITCH.x + PITCH.w + 4
      ) {
        if (checkOutOfBounds(world)) sounds.click();
      }
    }
  }
}
