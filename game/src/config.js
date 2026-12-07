// config.js — every tunable number for Strikers' Cup lives here.
// One job: constants. No logic, no imports.
export const CANVAS = { w: 1280, h: 720 };

// Pitch rectangle on the canvas (stands sit around it).
export const PITCH = { x: 110, y: 84, w: 1060, h: 552 };
export const GOAL = { halfWidth: 72, depth: 26, crossbar: 46 };

export const MATCH = {
  halfSeconds: 60, // a half lasts 60 real seconds
  halves: 2,
  halftimePause: 3.5, // seconds the half-time card shows
  goalPause: 2.8, // seconds the GOAL! banner shows
  outPause: 0.9, // seconds a throw-in / goal-kick restart pauses
};

export const TEAMS = {
  home: {
    name: 'Amber Foxes',
    short: 'FOX',
    shirt: '#f59e0b',
    trim: '#92400e',
    shorts: '#451a03',
    number: '#ffffff',
    attacksRight: true,
  },
  away: {
    name: 'Teal Sharks',
    short: 'SHK',
    shirt: '#0d9488',
    trim: '#134e4a',
    shorts: '#042f2e',
    number: '#ffffff',
    attacksRight: false,
  },
};

// Formation spots, as fractions of the pitch measured from the team's own
// goal line (x) and from the top touchline (y). Five-a-side: GK, 2 DF, MF, FW.
export const FORMATION = [
  { role: 'GK', num: 1, fx: 0.045, fy: 0.5 },
  { role: 'DF', num: 2, fx: 0.24, fy: 0.26 },
  { role: 'DF', num: 3, fx: 0.24, fy: 0.74 },
  { role: 'MF', num: 4, fx: 0.47, fy: 0.5 },
  { role: 'FW', num: 5, fx: 0.68, fy: 0.5 },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 215,
  sprintMultiplier: 1.42,
  dribbleFactor: 0.86, // carrying the ball slows a player a little
  staminaMax: 100,
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  staminaSprintFloor: 12, // below this, sprint is refused
  pickupRadius: 17,
  tackleRadius: 20,
  pickupCooldown: 0.35, // seconds after losing the ball before re-pickup
};

export const BALL = {
  radius: 8,
  friction: 0.55, // exponential damping per second on the ground
  passSpeed: 540,
  shotBaseSpeed: 540,
  shotChargeSpeed: 520,
  shotRise: 240, // vertical speed added per unit of charge
  gravity: 620, // pulls the ball's height (z) back down
  bounce: 0.45, // height retained on a bounce
  maxSpeed: 1150,
};

export const CROWD = {
  dots: 620, // spectators drawn in the stands
  palette: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e7e5e4', '#a78bfa'],
};

export const CONTROLS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  pass: ['KeyJ', 'Space'],
  shoot: ['KeyK', 'KeyX'],
  start: ['Enter'],
  pause: ['KeyP'],
  mute: ['KeyM'],
};
