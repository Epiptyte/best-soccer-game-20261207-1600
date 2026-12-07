// physics.js — the ball and the bodies. One job: move things and answer
// "who is touching the ball?" No game rules live here, only motion.
import { BALL, PITCH, GOAL } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Exponential ground friction: a rolling ball slows smoothly, never reverses.
export function applyFriction(v, dt) {
  const f = Math.exp(-BALL.friction * dt);
  return v * f;
}

// Step a free ball: friction, height (z) under gravity, ground bounce.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= BALL.gravity * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -40) {
      ball.vz = -ball.vz * BALL.bounce;
      ball.vx *= 0.82;
      ball.vy *= 0.82;
    } else {
      ball.vz = 0;
    }
  }
  ball.vx = applyFriction(ball.vx, dt);
  ball.vy = applyFriction(ball.vy, dt);
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > BALL.maxSpeed) {
    const k = BALL.maxSpeed / sp;
    ball.vx *= k;
    ball.vy *= k;
  }
}

// Keep a player inside the pitch, a little inside the touchlines.
export function clampToPitch(p, margin = 6) {
  p.x = clamp(p.x, PITCH.x + margin, PITCH.x + PITCH.w - margin);
  p.y = clamp(p.y, PITCH.y + margin, PITCH.y + PITCH.h - margin);
}

// Push two overlapping players apart so they cannot stand inside each other.
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 24;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}

// Did the ball cross a goal line, low enough to count, inside the mouth?
// Returns 'home' | 'away' | null. Home attacks right, away attacks left.
export function goalScored(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  if (ball.z >= GOAL.crossbar) return null;
  if (ball.x > PITCH.x + PITCH.w + GOAL.depth && Math.abs(ball.y - cy) < GOAL.halfWidth) {
    return 'home';
  }
  if (ball.x < PITCH.x - GOAL.depth && Math.abs(ball.y - cy) < GOAL.halfWidth) {
    return 'away';
  }
  return null;
}

// Did the ball hit a goalpost (the two uprights of either goal)?
export function hitPost(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  const posts = [
    { x: PITCH.x, y: cy - GOAL.halfWidth },
    { x: PITCH.x, y: cy + GOAL.halfWidth },
    { x: PITCH.x + PITCH.w, y: cy - GOAL.halfWidth },
    { x: PITCH.x + PITCH.w, y: cy + GOAL.halfWidth },
  ];
  for (const post of posts) {
    if (dist(ball.x, ball.y, post.x, post.y) < BALL.radius + 5 && ball.z < GOAL.crossbar + 12) {
      return post;
    }
  }
  return null;
}

// Bounce the ball off a post: reflect its velocity around the post normal.
export function bounceOffPost(ball, post) {
  const nx = (ball.x - post.x) / (dist(ball.x, ball.y, post.x, post.y) || 1);
  const ny = (ball.y - post.y) / (dist(ball.x, ball.y, post.x, post.y) || 1);
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    ball.vx *= 0.75;
    ball.vy *= 0.75;
    ball.x = post.x + nx * (BALL.radius + 6);
    ball.y = post.y + ny * (BALL.radius + 6);
  }
}
