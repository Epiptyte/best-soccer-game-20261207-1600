// ai.js — what every player who is NOT controlled by the human does.
// One job: decide where each AI player runs and when it shoots or passes.
// The human's player is driven by input instead; the goalkeeper gets its own
// specialised logic because it guards a line, not a zone.
import { PITCH, PLAYER, FORMATION } from './config.js';
import { clamp, dist } from './physics.js';

function homeSpot(player, attackRight) {
  const spot = FORMATION[player.slot];
  const fx = attackRight ? spot.fx : 1 - spot.fx;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + spot.fy * PITCH.h,
  };
}

// Where a player wants to be when its team does NOT have the ball:
// goalside of the ball, shifted toward its home spot.
function defensiveSpot(player, ball, attackRight) {
  const home = homeSpot(player, attackRight);
  const ownGoalX = attackRight ? PITCH.x : PITCH.x + PITCH.w;
  const t = 0.55; // how far toward the ball the line steps up
  return {
    x: home.x + (ball.x - home.x) * t * 0.6 + (ownGoalX - home.x) * 0.15,
    y: home.y + (ball.y - home.y) * t,
  };
}

// Where a player wants to be when its team HAS the ball: spread out, offer
// a passing lane, and push up the pitch a little.
function supportSpot(player, ball, attackRight) {
  const home = homeSpot(player, attackRight);
  const dir = attackRight ? 1 : -1;
  const push = player.role === 'FW' ? 0.16 : player.role === 'MF' ? 0.08 : 0.02;
  return {
    x: clamp(home.x + dir * push * PITCH.w + (ball.x - home.x) * 0.12, PITCH.x + 20, PITCH.x + PITCH.w - 20),
    y: clamp(home.y + (ball.y - home.y) * 0.18, PITCH.y + 24, PITCH.y + PITCH.h - 24),
  };
}

// The goalkeeper: shuffle along its line tracking the ball, come out a little
// when the ball is close, and dive at a shot that is heading for its goal.
export function goalkeeperMove(gk, ball, dt) {
  const attackRight = gk.team === 'home';
  const lineX = attackRight ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
  const cy = PITCH.y + PITCH.h / 2;
  const ballDist = dist(ball.x, ball.y, lineX, cy);
  const comeOut = clamp(1 - ballDist / 420, 0, 1) * 46;
  const targetX = attackRight ? lineX + comeOut : lineX - comeOut;
  const targetY = clamp(cy + (ball.y - cy) * 0.62, cy - 74, cy + 74);
  return moveToward(gk, targetX, targetY, PLAYER.walkSpeed * 0.92, dt);
}

// Steer a player toward a point at a capped speed; returns the velocity used.
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) {
    p.vx = 0;
    p.vy = 0;
    return { x: 0, y: 0 };
  }
  const s = Math.min(speed, d / Math.max(dt, 0.001) * 0.9);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facingX = dx / d;
  p.facingY = dy / d;
  return { x: p.vx, y: p.vy };
}

// One AI decision step for a non-controlled outfield player.
// Returns an action string when the player should do something with the ball.
export function decideOutfield(world, p, dt) {
  const ball = world.ball;
  const attackRight = p.team === 'home';
  const hasBall = world.owner === p;
  const myTeamHasBall = world.owner && world.owner.team === p.team;
  const speed = PLAYER.walkSpeed * (0.72 + 0.28 * (p.stamina / 100));

  if (hasBall) {
    // Carry it up the pitch, veering away from the nearest opponent.
    const dir = attackRight ? 1 : -1;
    let tx = p.x + dir * 160;
    let ty = p.y;
    let nearest = null;
    let nearestD = 1e9;
    for (const o of world.players) {
      if (o.team === p.team) continue;
      const d = dist(p.x, p.y, o.x, o.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = o;
      }
    }
    if (nearest && nearestD < 90) {
      // Sidestep the presser: run to the open side of them.
      ty = p.y + (p.y < nearest.y ? -70 : 70);
    }
    moveToward(p, tx, clamp(ty, PITCH.y + 20, PITCH.y + PITCH.h - 20), speed * 0.9, dt);
    // Shoot when close and central; pass when a presser is right on top.
    const goalX = attackRight ? PITCH.x + PITCH.w : PITCH.x;
    const goalD = dist(p.x, p.y, goalX, PITCH.y + PITCH.h / 2);
    if (goalD < 260 && Math.abs(p.y - (PITCH.y + PITCH.h / 2)) < 150) return 'shoot';
    if (nearest && nearestD < 46) return 'pass';
    return null;
  }

  if (myTeamHasBall) {
    const spot = supportSpot(p, ball, attackRight);
    moveToward(p, spot.x, spot.y, speed * 0.75, dt);
    return null;
  }

  // Defending: the closest outfield player presses the carrier, the rest
  // drop into their defensive shape.
  const presser = nearestOutfieldTo(world, ball.x, ball.y, p.team);
  if (presser === p) {
    const carrier = world.owner;
    const tx = carrier ? carrier.x : ball.x;
    const ty = carrier ? carrier.y : ball.y;
    moveToward(p, tx, ty, speed * 1.04, dt);
  } else {
    const spot = defensiveSpot(p, ball, attackRight);
    moveToward(p, spot.x, spot.y, speed * 0.8, dt);
  }
  return null;
}

export function nearestOutfieldTo(world, x, y, team) {
  let best = null;
  let bestD = 1e9;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
