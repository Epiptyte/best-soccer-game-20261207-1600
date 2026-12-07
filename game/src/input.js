// input.js — keyboard and mouse state, one job: answer "what is the player
// doing right now?" The game loop polls this; nothing else reads the DOM.
import { CONTROLS } from './config.js';

const KEY_TO_ACTION = new Map();
for (const [action, codes] of Object.entries(CONTROLS)) {
  for (const code of codes) KEY_TO_ACTION.set(code, action);
}

export class Input {
  constructor(canvas) {
    this.down = new Set(); // action names held down
    this.pressed = new Set(); // action names pressed since last poll
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      const action = KEY_TO_ACTION.get(e.code);
      if (!action) return;
      e.preventDefault();
      if (!this.down.has(action)) this.pressed.add(action);
      this.down.add(action);
    });
    window.addEventListener('keyup', (e) => {
      const action = KEY_TO_ACTION.get(e.code);
      if (action) this.down.delete(action);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouse.clicked = true;
    });
  }

  held(action) {
    return this.down.has(action);
  }

  // True once per physical press; the game loop consumes it each frame.
  wasPressed(action) {
    return this.pressed.has(action);
  }

  // Movement axis, normalised, from WASD / arrows.
  moveAxis() {
    let x = 0;
    let y = 0;
    if (this.down.has('left')) x -= 1;
    if (this.down.has('right')) x += 1;
    if (this.down.has('up')) y -= 1;
    if (this.down.has('down')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  // Called at the end of every frame: edge-triggered presses expire.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
