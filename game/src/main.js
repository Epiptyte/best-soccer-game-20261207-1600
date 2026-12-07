// main.js — the entry point. One job: wire the canvas, the loop and the
// debug hooks together, and hand each frame to world + render.
import { CANVAS } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { createWorld, updateWorld, startMatch } from './world.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS.w;
canvas.height = CANVAS.h;
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const sounds = new SoundBank();
const world = createWorld();

let last = performance.now();
let pausedBefore = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Audio may only start after a user gesture: unlock on real input, never
  // every frame (a suspended context logs a warning on each resume attempt).
  if (input.pressed.size > 0 || input.mouse.clicked) sounds.unlock();

  if (input.wasPressed('mute')) sounds.toggleMute();

  if (world.phase === 'title' || world.phase === 'fulltime') {
    if (input.wasPressed('start')) {
      sounds.click();
      startMatch(world);
    }
  } else if (input.wasPressed('pause')) {
    if (world.phase === 'play') {
      pausedBefore = true;
      world.phase = 'paused';
    } else if (world.phase === 'paused') {
      world.phase = 'play';
    }
  }

  updateWorld(world, input, sounds, dt, now / 1000);
  draw(ctx, world, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Debug hooks for automated play-testing and screenshots. They only move the
// match between states the game itself can reach; they change no rules.
window.__soccer = {
  world,
  version: 'strikers-cup-1.0.0',
  // Jump the clock to a moment inside the current half (title screen first
  // starts the match so the shot shows real play).
  playFrom(seconds) {
    if (world.phase === 'title' || world.phase === 'fulltime') startMatch(world);
    world.clock = Math.max(0, Math.min(seconds, 59));
  },
  // Score a goal for a team, through the game's own goal path: a hard shot
  // from just outside the box, fast enough that friction cannot stop it
  // short of the line and the keeper cannot gather it.
  goal(team) {
    if (world.phase === 'title' || world.phase === 'fulltime') startMatch(world);
    world.phase = 'play';
    world.ball.x = team === 'home' ? 1000 : 280;
    world.ball.y = 360;
    world.ball.z = 0;
    world.ball.vx = team === 'home' ? 1300 : -1300;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.owner = null;
    world.lastTouch = team;
  },
  // Skip straight to the full-time screen.
  endMatch() {
    if (world.phase === 'title') startMatch(world);
    world.score.home = 2;
    world.score.away = 1;
    world.half = 2;
    world.clock = 60;
    world.phase = 'fulltime';
    world.phaseTime = 0;
    world.winner = 'home';
    world.crowdExcitement = 1;
  },
  state() {
    return {
      phase: world.phase,
      half: world.half,
      clock: world.clock,
      score: { ...world.score },
      ball: { ...world.ball },
      owner: world.owner ? `${world.owner.team}:${world.owner.role}${world.owner.num}` : null,
      controlled: world.controlled ? `${world.controlled.team}:${world.controlled.role}${world.controlled.num}` : null,
    };
  },
};

requestAnimationFrame(frame);
