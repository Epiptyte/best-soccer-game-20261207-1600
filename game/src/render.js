// render.js — everything the eye sees. One job: draw the world on a canvas.
// It reads state, never changes it.
import { CANVAS, PITCH, GOAL, TEAMS, MATCH, CROWD } from './config.js';

// Spectator dots, placed once per page load so the crowd is stable.
const crowdDots = [];
(function seedCrowd() {
  let seed = 20261207;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < CROWD.dots; i++) {
    const zone = rnd();
    let x;
    let y;
    if (zone < 0.38) {
      // top stand
      x = 30 + rnd() * (CANVAS.w - 60);
      y = 8 + rnd() * 58;
    } else if (zone < 0.76) {
      // bottom stand
      x = 30 + rnd() * (CANVAS.w - 60);
      y = CANVAS.h - 66 + rnd() * 58;
    } else if (zone < 0.88) {
      // left stand
      x = 12 + rnd() * 66;
      y = PITCH.y + rnd() * PITCH.h;
    } else {
      // right stand
      x = CANVAS.w - 78 + rnd() * 66;
      y = PITCH.y + rnd() * PITCH.h;
    }
    crowdDots.push({
      x,
      y,
      color: CROWD.palette[Math.floor(rnd() * CROWD.palette.length)],
      phase: rnd() * Math.PI * 2,
      speed: 6 + rnd() * 5,
    });
  }
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Grass with mowing stripes.
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.fillStyle = '#2b8f3e';
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) ctx.fillRect(PITCH.x + (i * PITCH.w) / 8, PITCH.y, PITCH.w / 8, PITCH.h);
  }
  // Touchlines and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - 150;
    ctx.strokeRect(bx, PITCH.y + PITCH.h / 2 - 150, 150, 300);
    const sx = left ? PITCH.x : PITCH.x + PITCH.w - 62;
    ctx.strokeRect(sx, PITCH.y + PITCH.h / 2 - 86, 62, 172);
    ctx.beginPath();
    ctx.arc(left ? PITCH.x + 150 : PITCH.x + PITCH.w - 150, PITCH.y + PITCH.h / 2, 78, left ? -0.9 : Math.PI - 0.9, left ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(left ? PITCH.x + 108 : PITCH.x + PITCH.w - 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(left ? PITCH.x : PITCH.x + PITCH.w, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL.depth) / 5, cy - GOAL.halfWidth);
      ctx.lineTo(gx + (i * GOAL.depth) / 5, cy + GOAL.halfWidth);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.w, cy - GOAL.halfWidth);
    ctx.lineTo(gx, cy - GOAL.halfWidth);
    ctx.lineTo(gx, cy + GOAL.halfWidth);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.w, cy + GOAL.halfWidth);
    ctx.stroke();
  }
}

function drawCrowd(ctx, world, now) {
  const excitement = world.crowdExcitement;
  for (const dot of crowdDots) {
    const jump = Math.max(0, Math.sin(now * dot.speed + dot.phase)) * excitement * 7;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, world) {
  for (const p of world.players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 5, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (p.controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 28);
      ctx.lineTo(p.x - 6, p.y - 19);
      ctx.lineTo(p.x + 6, p.y - 19);
      ctx.closePath();
      ctx.fill();
    }
    // Body: shirt circle with trim ring and number.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.facingX * 12, p.y + p.facingY * 12);
    ctx.stroke();
    // Number.
    ctx.fillStyle = team.number;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Stamina arc under a tired player.
    if (p.stamina < 35) {
      ctx.strokeStyle = p.stamina < 18 ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16.5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const lift = b.z * 0.55; // the ball rises on screen as its height grows
  const scale = 1 + b.z * 0.004;
  // Shadow stays on the grass and shrinks as the ball climbs.
  const shadowScale = Math.max(0.35, 1 - b.z * 0.006);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - lift;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(b.x, by, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (const [ox, oy] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) {
    ctx.beginPath();
    ctx.arc(b.x + ox * scale, by + oy * scale, 1.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}
const BALL_RADIUS = 8;

function drawConfetti(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.z * 0.4, pt.size, pt.size * 0.7);
  }
  ctx.globalAlpha = 1;
}

function fmtClock(seconds) {
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, world) {
  const w = 340;
  const h = 46;
  const x = (CANVAS.w - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('FOX', x + 42, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.score.home}  -  ${world.score.away}`, x + w / 2, y + h / 2);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('SHK', x + w - 42, y + h / 2);
  // Clock + half, right of the score.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#fbbf24';
  const halfLabel = world.phase === 'fulltime' ? 'FULL TIME' : world.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(`${fmtClock(world.clock)}  ${halfLabel}`, x + w / 2, y + h + 16);
}

function drawHud(ctx, world) {
  drawScoreboard(ctx, world);
  // Stamina bar for the controlled player, bottom-left, with the controls
  // hint on a second line inside the same panel.
  const me = world.controlled;
  if (me && world.phase === 'play') {
    const x = 24;
    const y = CANVAS.h - 54;
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    roundRect(ctx, x - 6, y - 6, 372, 46, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STAMINA', x, y + 8);
    ctx.fillStyle = '#334155';
    roundRect(ctx, x + 74, y + 1, 120, 12, 6);
    ctx.fill();
    ctx.fillStyle = me.stamina > 35 ? '#22c55e' : me.stamina > 15 ? '#f59e0b' : '#ef4444';
    roundRect(ctx, x + 74, y + 1, Math.max(12, (120 * me.stamina) / 100), 12, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('Shift sprint  •  J pass  •  K shoot (hold)  •  Click shoot', x, y + 28);
  }
  // Restart label.
  if (world.messageTime > 0) {
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRect(ctx, CANVAS.w / 2 - 70, PITCH.y + 14, 140, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, CANVAS.w / 2, PITCH.y + 31);
  }
  // Shot charge bar above the controlled player.
  if (world.charging && world.controlled) {
    const p = world.controlled;
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRect(ctx, p.x - 34, p.y - 46, 68, 10, 5);
    ctx.fill();
    ctx.fillStyle = world.shotCharge > 0.75 ? '#ef4444' : '#fbbf24';
    roundRect(ctx, p.x - 32, p.y - 44, 64 * world.shotCharge, 6, 3);
    ctx.fill();
  }
}

function drawBanner(ctx, title, sub, color) {
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(title, CANVAS.w / 2, CANVAS.h / 2 - 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(sub, CANVAS.w / 2, CANVAS.h / 2 + 44);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(15,23,42,0.62)';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText("STRIKERS' CUP", CANVAS.w / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Amber Foxes  vs  Teal Sharks  •  5-a-side  •  2 × 60 seconds', CANVAS.w / 2, 252);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Move  WASD / Arrows      Sprint  Shift      Pass  J / Space', CANVAS.w / 2, 330);
  ctx.fillText('Shoot  K (hold to charge)      or click where you want the shot to go', CANVAS.w / 2, 360);
  ctx.fillText('Shape the move: pass to space, press to win it back, mind your stamina.', CANVAS.w / 2, 390);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', CANVAS.w / 2, 462);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('P pause  •  M mute', CANVAS.w / 2, 505);
}

function drawFullTime(ctx, world) {
  const home = TEAMS.home.name;
  const away = TEAMS.away.name;
  const result =
    world.winner === 'home'
      ? `${home} win ${world.score.home} – ${world.score.away}!`
      : world.winner === 'away'
        ? `${away} win ${world.score.away} – ${world.score.home}!`
        : `Dead level at ${world.score.home} – ${world.score.away}.`;
  drawBanner(ctx, 'FULL TIME', result, '#fbbf24');
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    `Passes ${world.stats.passes}   •   Shots ${world.stats.shots}   •   Tackles ${world.stats.tackles}`,
    CANVAS.w / 2,
    CANVAS.h / 2 + 92,
  );
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER to play again', CANVAS.w / 2, CANVAS.h / 2 + 138);
}

export function draw(ctx, world, now) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawCrowd(ctx, world, now);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  ctx.restore();
  drawHud(ctx, world);

  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'goal') {
    const team = TEAMS[world.goalScorer];
    drawBanner(ctx, 'GOAL!', `${team.name} score — ${world.score.home} : ${world.score.away}`, team.shirt);
  }
  if (world.phase === 'halftime') {
    drawBanner(ctx, 'HALF TIME', `${TEAMS.home.short} ${world.score.home} – ${world.score.away} ${TEAMS.away.short}`, '#ffffff');
  }
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  if (world.phase === 'paused') {
    drawBanner(ctx, 'PAUSED', 'Press P to resume', '#ffffff');
  }
}
