// input.js — one job: the shared keyboard.
// Two players on one keyboard, with input buffering so a move pressed during
// recovery still comes out on the next free frame (criterion 3: inputs that
// come out when you mean them).

import { KEYS } from './config.js';

const GAME_CODES = new Set([
  ...Object.values(KEYS.p1), ...Object.values(KEYS.p2),
  KEYS.start, KEYS.pause,
]);

export class KeyboardInput {
  constructor() {
    this.held = new Set();
    this.pressed = []; // { code, t } — consumed once per frame
    this.frame = 0;
    this.onFirstGesture = null;
    this._down = (e) => {
      if (!GAME_CODES.has(e.code)) return;
      e.preventDefault();
      if (!this.held.has(e.code)) this.pressed.push({ code: e.code, t: this.frame });
      this.held.add(e.code);
      if (this.onFirstGesture) { const cb = this.onFirstGesture; this.onFirstGesture = null; cb(); }
    };
    this._up = (e) => { this.held.delete(e.code); };
    window.addEventListener('keydown', this._down);
    window.addEventListener('keyup', this._up);
  }

  isHeld(code) { return this.held.has(code); }

  // True once, on the frame the key went down (consumed by the caller).
  wasPressed(code) {
    const i = this.pressed.findIndex((p) => p.code === code);
    if (i < 0) return false;
    this.pressed.splice(i, 1);
    return true;
  }

  endFrame(frame) {
    this.frame = frame;
    // Drop presses older than 12 frames: a stale press must never fire late.
    this.pressed = this.pressed.filter((p) => frame - p.t <= 12);
  }

  destroy() {
    window.removeEventListener('keydown', this._down);
    window.removeEventListener('keyup', this._up);
  }
}

// Reads one player's intent for the current frame from the keyboard state.
export function readPlayerIntent(input, map) {
  const held = input.held;
  let move = 0;
  if (held.has(map.left)) move -= 1;
  if (held.has(map.right)) move += 1;
  // Each press is consumed exactly once; the special (jab+sweep together)
  // is read from the same consumed presses, not re-queried.
  const jabPressed = input.wasPressed(map.jab);
  const sweepPressed = input.wasPressed(map.sweep);
  return {
    move,
    jump: input.wasPressed(map.jump),
    block: held.has(map.block),
    jab: jabPressed,
    sweep: sweepPressed,
    lunge: input.wasPressed(map.lunge),
    special: (jabPressed && held.has(map.sweep)) ||
             (sweepPressed && held.has(map.jab)),
  };
}
