// EMBER & RIME — Duel at the Last Lantern
// config.js — one job: every number the game runs on (arena, fighters, moves,
// rounds, timing). No logic lives here, so tuning never touches the other files.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 560; // feet line of the lantern bridge
export const STAGE_LEFT = 90;
export const STAGE_RIGHT = 1190;
export const GRAVITY = 0.62;
export const JUMP_VY = -11.5;
export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;

// Move table: startup / active / recovery in frames at 60fps, reach in px,
// damage, knockback, hitstop frames, meter gained on a clean hit.
export const MOVES = {
  jab:    { startup: 4,  active: 3, recovery: 8,  range: 78,  dmg: 5,  push: 2.5, hitstop: 4,  meter: 10, low: false },
  sweep:  { startup: 9,  active: 4, recovery: 16, range: 112, dmg: 9,  push: 4.0, hitstop: 5,  meter: 12, low: true  },
  lunge:  { startup: 14, active: 5, recovery: 24, range: 172, dmg: 14, push: 7.0, hitstop: 8,  meter: 16, low: false, shake: 7 },
  special:{ startup: 10, active: 6, recovery: 20, range: 320, dmg: 22, push: 10,  hitstop: 10, meter: 0,  low: false, shake: 10, flash: true },
};

export const CHIP_DAMAGE = 1; // damage a blocked hit still deals
export const BLOCK_METER = 4; // meter both fighters gain on a block
export const HIT_METER_TAKEN = 5; // meter the defender gains when hit

// Per-fighter flavour: speed, size, colours. Ash is broad and slow, Rime tall
// and quick — the match-up reads in silhouette before a single punch lands.
export const FIGHTER_DEFS = {
  ash: {
    name: 'ASH', title: 'Keeper of the Ember Lantern',
    color: '#ff7a1a', colorSoft: '#ffb347', colorDark: '#7a2e00',
    robe: '#2b2320', robeDark: '#191312', skin: '#e8b98a',
    width: 104, height: 186, walkSpeed: 3.1, jumpVy: JUMP_VY,
  },
  rime: {
    name: 'RIME', title: 'Warden of the Frost Lantern',
    color: '#59d8ff', colorSoft: '#c8f4ff', colorDark: '#0b4a66',
    robe: '#1d2b33', robeDark: '#101a20', skin: '#dceef5',
    width: 84, height: 218, walkSpeed: 3.6, jumpVy: JUMP_VY,
  },
};

// Keyboard map: two players, one shared keyboard.
export const KEYS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    jab: 'KeyF', sweep: 'KeyG', lunge: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    jab: 'Comma', sweep: 'Period', lunge: 'Slash',
  },
  start: 'Enter',
  pause: 'KeyP',
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Deterministic PRNG (mulberry32) so screenshot scenes render identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
