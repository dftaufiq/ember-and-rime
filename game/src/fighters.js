// fighters.js — one job: what Ash and Rime ARE and how they look.
// Fighter definitions (stats, move state) and every pose drawn in canvas
// vector art — original characters, no borrowed sprites.

import { FIGHTER_DEFS, MOVES, clamp } from './config.js';

export function createFighter(kind, x) {
  const def = FIGHTER_DEFS[kind];
  return {
    kind, name: def.name, title: def.title,
    color: def.color, colorSoft: def.colorSoft, colorDark: def.colorDark,
    robe: def.robe, robeDark: def.robeDark, skin: def.skin,
    width: def.width, height: def.height, walkSpeed: def.walkSpeed,
    x, y: 0, vx: 0, vy: 0, onGround: true,
    facing: kind === 'ash' ? 1 : -1,
    hp: 100, meter: 0, roundsWon: 0,
    state: 'idle', // idle | walk | jump | block | attack | hit | ko | win
    move: null, // { name, phase, t } while an attack is running
    attackHasHit: false,
    buffer: null, // { name, t } — an input pressed during recovery, queued
    animT: 0, // frames spent in the current pose (drives bob / swing)
    flashT: 0, // white hit-flash frames remaining
    blockT: 0, // guard-shimmer age
    koT: 0,
  };
}

export function resetFighterForRound(f, x) {
  f.x = x; f.y = 0; f.vx = 0; f.vy = 0; f.onGround = true;
  f.hp = 100; f.meter = 0;
  f.state = 'idle'; f.move = null; f.attackHasHit = false; f.buffer = null;
  f.animT = 0; f.flashT = 0; f.blockT = 0; f.koT = 0;
  f.facing = f.kind === 'ash' ? 1 : -1;
}

export function startMove(f, name) {
  const data = MOVES[name];
  f.move = { name, phase: 'startup', t: 0, data };
  f.state = 'attack';
  f.animT = 0;
  f.attackHasHit = false;
}

export function movePhaseDuration(move) {
  if (move.phase === 'startup') return move.data.startup;
  if (move.phase === 'active') return move.data.active;
  return move.data.recovery;
}

// Attack reach box while the move is in its active frames, in world coords.
// Returns null outside the active window.
export function activeHitBox(f, groundY) {
  if (!f.move || f.move.phase !== 'active') return null;
  const d = f.move.data;
  const front = f.x + f.facing * (f.width / 2);
  const x0 = f.facing > 0 ? front : front - d.range;
  const top = d.low ? groundY - 42 : groundY - f.height - 6;
  const bottom = groundY - 2;
  return { x0, x1: x0 + d.range, y0: top, y1: bottom, move: f.move.name, data: d };
}

export function bodyBox(f, groundY) {
  return {
    x0: f.x - f.width / 2, x1: f.x + f.width / 2,
    y0: groundY - f.height, y1: groundY,
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- sprite drawing: one function per fighter, pose from state + move ----

export function drawFighter(ctx, f, groundY, time) {
  const def = FIGHTER_DEFS[f.kind];
  const bob = Math.sin(time / 22 + (f.kind === 'ash' ? 0 : 2.1)) * 2;
  const y = groundY - f.y;
  ctx.save();
  ctx.translate(f.x, y);
  // Shadow on the bridge planks.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 2, f.width * 0.62, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // The sprite art is drawn at its base size, then scaled to the fighter's
  // real height — one scale factor keeps every pose proportional.
  const k = def.height / (f.kind === 'ash' ? 142 : 168);
  ctx.scale(k, k);
  if (f.state === 'ko') { drawKoPose(ctx, f, def); ctx.restore(); return; }
  if (f.state === 'win') { drawWinPose(ctx, f, def, time); ctx.restore(); return; }

  const lean = f.state === 'walk' ? f.facing * 0.08 : 0;
  const crouch = f.state === 'block' ? 10 : 0;
  ctx.rotate(lean);
  ctx.translate(0, crouch);

  // Attack reach: the limb / weapon extends with the move's progress.
  let reach = 0;
  let swing = 0;
  if (f.move) {
    const d = f.move.data;
    const phaseT = f.move.t / movePhaseDuration(f.move);
    if (f.move.phase === 'startup') { reach = -6 + phaseT * 10; swing = -0.5 + phaseT * 0.5; }
    else if (f.move.phase === 'active') { reach = d.range * 0.85; swing = 0.15; }
    else { reach = d.range * 0.85 * (1 - phaseT); swing = 0.15 * (1 - phaseT); }
  }
  if (f.kind === 'ash') drawAsh(ctx, f, def, bob, reach, swing, time);
  else drawRime(ctx, f, def, bob, reach, swing, time);

  // Hit flash: a white veil over the sprite for a few frames.
  if (f.flashT > 0) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -f.height / 2, f.width / 2 + 6, f.height / 2 + 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Block: a readable guard shimmer in front of the fighter.
  if (f.state === 'block') {
    const gx = f.facing * (f.width / 2 + 12);
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(f.blockT / 5);
    ctx.strokeStyle = f.colorSoft;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(gx, -f.height * 0.55, 46, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = f.colorSoft;
    ctx.beginPath();
    ctx.arc(gx, -f.height * 0.55, 46, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawAsh(ctx, f, def, bob, reach, swing, time) {
  const h = 142; // base units: drawFighter scales these to the real height
  const dir = f.facing;
  // Brazier glow behind the shoulders.
  const glow = ctx.createRadialGradient(-dir * 8, -h + 26 + bob, 4, -dir * 8, -h + 26 + bob, 46);
  glow.addColorStop(0, 'rgba(255,150,40,0.55)');
  glow.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(-dir * 8, -h + 26 + bob, 46, 0, Math.PI * 2); ctx.fill();
  // Cloak: broad, hunched trapezoid.
  ctx.fillStyle = def.robe;
  ctx.beginPath();
  ctx.moveTo(-34, -6); ctx.lineTo(-26, -h + 18 + bob);
  ctx.quadraticCurveTo(0, -h - 6 + bob, 26, -h + 18 + bob);
  ctx.lineTo(34, -6); ctx.quadraticCurveTo(0, 4, -34, -6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Ember hem: glowing coals along the cloak's bottom edge.
  ctx.fillStyle = def.color;
  for (let i = -2; i <= 2; i++) {
    const cx = i * 12, cy = -8 + Math.abs(i) * 2;
    ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  // Hood + ember eyes.
  ctx.fillStyle = def.robeDark;
  ctx.beginPath(); ctx.arc(dir * 4, -h + 8 + bob, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(dir * 9, -h + 6 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(dir * 9, -h + 13 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
  // Brazier on the back: iron bowl with a live flame.
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath(); ctx.arc(-dir * 16, -h + 30 + bob, 11, 0, Math.PI); ctx.fill();
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(-dir * 16 - 6, -h + 28 + bob);
  ctx.quadraticCurveTo(-dir * 16, -h + 8 + bob + Math.sin(time / 6) * 3, -dir * 16 + 6, -h + 28 + bob);
  ctx.closePath(); ctx.fill();
  // Attack arm: a wide ember arc that extends with the move.
  const armY = -h * 0.62 + bob;
  ctx.save();
  ctx.translate(dir * 10, armY);
  ctx.rotate(dir * swing * 0.9);
  ctx.fillStyle = def.robe;
  rr(ctx, 0, -7, 34 + reach, 14, 7); ctx.fill();
  if (reach > 20) {
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(34 + reach, 0, 9 + Math.sin(time / 4) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.colorSoft;
    ctx.beginPath(); ctx.arc(34 + reach, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Legs: two heavy boots planted on the planks.
  ctx.fillStyle = def.robeDark;
  rr(ctx, -22, -16, 16, 16, 4); ctx.fill();
  rr(ctx, 8, -16, 16, 16, 4); ctx.fill();
}

function drawRime(ctx, f, def, bob, reach, swing, time) {
  const h = 168; // base units: drawFighter scales these to the real height
  const dir = f.facing;
  // Frost glow around the staff lantern.
  const glow = ctx.createRadialGradient(dir * 26, -h + 6 + bob, 4, dir * 26, -h + 6 + bob, 52);
  glow.addColorStop(0, 'rgba(120,220,255,0.5)');
  glow.addColorStop(1, 'rgba(120,220,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(dir * 26, -h + 6 + bob, 52, 0, Math.PI * 2); ctx.fill();
  // Robe: tall, narrow, upright.
  ctx.fillStyle = def.robe;
  ctx.beginPath();
  ctx.moveTo(-20, -6); ctx.lineTo(-14, -h + 26 + bob);
  ctx.quadraticCurveTo(0, -h - 8 + bob, 14, -h + 26 + bob);
  ctx.lineTo(20, -6); ctx.quadraticCurveTo(0, 4, -20, -6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Frost hem: pale shards along the robe edge.
  ctx.fillStyle = def.colorSoft;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 11 - 3, -6); ctx.lineTo(i * 11, -16); ctx.lineTo(i * 11 + 3, -6);
    ctx.closePath(); ctx.fill();
  }
  // Hood + icicle crown + pale eyes.
  ctx.fillStyle = def.robeDark;
  ctx.beginPath(); ctx.arc(dir * 3, -h + 10 + bob, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.colorSoft;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(dir * 3 + i * 8 - 3, -h + 2 + bob);
    ctx.lineTo(dir * 3 + i * 8, -h - 12 - Math.abs(i) * -4 + bob);
    ctx.lineTo(dir * 3 + i * 8 + 3, -h + 2 + bob);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(dir * 8, -h + 8 + bob, 2.4, 0, Math.PI * 2); ctx.fill();
  // Staff with the frost lantern: the long thin thrust that sells the range.
  const staffX = dir * 14, staffTop = -h - 6 + bob;
  ctx.strokeStyle = '#8fa8b5'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(staffX, -10); ctx.lineTo(staffX, staffTop); ctx.stroke();
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(staffX, staffTop - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(staffX, staffTop - 8, 4, 0, Math.PI * 2); ctx.fill();
  // Thrust arm + ice shard tip extending with the move.
  const armY = -h * 0.6 + bob;
  ctx.save();
  ctx.translate(dir * 8, armY);
  ctx.rotate(dir * swing * 0.7);
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26 + reach, 0); ctx.stroke();
  if (reach > 20) {
    ctx.fillStyle = def.colorSoft;
    ctx.beginPath();
    ctx.moveTo(26 + reach, -7); ctx.lineTo(44 + reach, 0); ctx.lineTo(26 + reach, 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Legs: slim, barely visible under the robe.
  ctx.fillStyle = def.robeDark;
  rr(ctx, -14, -14, 11, 14, 4); ctx.fill();
  rr(ctx, 4, -14, 11, 14, 4); ctx.fill();
}

function drawKoPose(ctx, f, def) {
  // Slumped on the planks, lantern dark: the round's loser, readable at once.
  // A pale rim light separates the body from the dark bridge.
  const dir = f.facing;
  ctx.rotate(dir * 0.04);
  ctx.fillStyle = def.robe;
  ctx.beginPath();
  ctx.ellipse(0, -14, 52, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = def.colorSoft;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -14, 52, 16, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = def.robeDark;
  ctx.beginPath(); ctx.arc(dir * 44, -16, 13, 0, Math.PI * 2); ctx.fill();
  // The fighter's lantern: a cold grey ember, no glow — and the staff,
  // dropped beside the body, its lantern dark.
  ctx.fillStyle = '#3c3c3c';
  ctx.beginPath(); ctx.arc(-dir * 40, -26, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-dir * 52, -38); ctx.lineTo(-dir * 28, -14); ctx.stroke();
  ctx.strokeStyle = '#5a6a75';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(dir * 8, -8); ctx.lineTo(dir * 62, -4); ctx.stroke();
  ctx.fillStyle = '#4a4a4a';
  ctx.beginPath(); ctx.arc(dir * 66, -4, 6, 0, Math.PI * 2); ctx.fill();
}

function drawWinPose(ctx, f, def, time) {
  // Victory: upright, lantern blazing, arm raised.
  const h = f.kind === 'ash' ? 142 : 168; // base units (scaled by drawFighter)
  const dir = f.facing;
  const glow = ctx.createRadialGradient(0, -h - 6, 4, 0, -h - 6, 70);
  glow.addColorStop(0, f.kind === 'ash' ? 'rgba(255,150,40,0.6)' : 'rgba(120,220,255,0.6)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, -h - 6, 70, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.robe;
  ctx.beginPath();
  ctx.moveTo(-30, -6); ctx.lineTo(-22, -h + 18);
  ctx.quadraticCurveTo(0, -h - 6, 22, -h + 18);
  ctx.lineTo(30, -6); ctx.quadraticCurveTo(0, 4, -30, -6);
  ctx.fill();
  ctx.fillStyle = def.robeDark;
  ctx.beginPath(); ctx.arc(dir * 4, -h + 8, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(dir * 9, -h + 6, 2.6, 0, Math.PI * 2); ctx.fill();
  // Raised lantern arm.
  ctx.save();
  ctx.translate(dir * 12, -h * 0.6);
  ctx.rotate(dir * -0.9 + Math.sin(time / 10) * 0.05);
  ctx.fillStyle = def.robe;
  rr(ctx, 0, -6, 40, 12, 6); ctx.fill();
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(46, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(46, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = def.robeDark;
  rr(ctx, -20, -16, 15, 16, 4); ctx.fill();
  rr(ctx, 6, -16, 15, 16, 4); ctx.fill();
}

// Width of the fighter at the moment, used by the outline / debug only.
export function fighterWidth(f) { return clamp(f.width, 40, 120); }
