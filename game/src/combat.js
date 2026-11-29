// combat.js — one job: the fight itself.
// Hit detection, ranges, damage, block, hitstop and KO. Nothing in here draws
// a pixel; it only changes fighter state and returns fight events the renderer
// and the sound layer consume.

import {
  MOVES, CHIP_DAMAGE, BLOCK_METER, HIT_METER_TAKEN, MAX_HP, MAX_METER,
  GROUND_Y, STAGE_LEFT, STAGE_RIGHT, GRAVITY, clamp,
} from './config.js';
import { startMove, movePhaseDuration, activeHitBox, bodyBox } from './fighters.js';

export function createSparks() {
  return { list: [], glows: [], shake: 0, flash: 0, floaters: [] };
}

export function spawnHitSpark(sparks, x, y, color, big) {
  const n = big ? 26 : 14;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (big ? 4.2 : 2.8) * (0.5 + Math.random());
    sparks.list.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
      life: big ? 26 : 16, maxLife: big ? 26 : 16,
      size: big ? 8 : 4.5, color,
    });
  }
  // A hot glow at the contact point so the hit lands even at thumbnail size.
  sparks.glows.push({ x, y, life: 12, maxLife: 12, size: big ? 85 : 55, color });
  if (big) sparks.shake = Math.max(sparks.shake, 7);
}

export function spawnBlockSpark(sparks, x, y, color) {
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
    sparks.list.push({
      x, y, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2,
      life: 12, maxLife: 12, size: 2.6, color,
    });
  }
}

export function addFloater(sparks, x, y, text, color) {
  sparks.floaters.push({ x, y, text, color, life: 42 });
}

export function updateSparks(sparks) {
  if (sparks.shake > 0) sparks.shake *= 0.82;
  if (sparks.shake < 0.3) sparks.shake = 0;
  if (sparks.flash > 0) sparks.flash -= 1;
  for (const p of sparks.list) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 1;
  }
  sparks.list = sparks.list.filter((p) => p.life > 0);
  for (const g of sparks.glows) g.life -= 1;
  sparks.glows = sparks.glows.filter((g) => g.life > 0);
  for (const f of sparks.floaters) { f.y -= 0.9; f.life -= 1; }
  sparks.floaters = sparks.floaters.filter((f) => f.life > 0);
}

// One frame of combat for a fighter: advance its move, apply gravity, keep
// it on the bridge. Returns events: [{ type: 'swing'|'land', move }].
export function stepFighter(f, intent, dtFrames, sfx) {
  const events = [];
  f.animT += 1;
  if (f.flashT > 0) f.flashT -= 1;
  if (f.state === 'ko' || f.state === 'win') { f.koT += 1; return events; }
  if (f.state === 'hit') {
    // Stunned: drift with the knockback, no movement, no attacks.
    f.x += f.vx; f.vx *= 0.7;
    f.x = clamp(f.x, STAGE_LEFT + f.width / 2, STAGE_RIGHT - f.width / 2);
    return events;
  }

  // Advance an attack through startup -> active -> recovery.
  if (f.move) {
    f.move.t += 1;
    if (f.move.t >= movePhaseDuration(f.move)) {
      if (f.move.phase === 'startup') {
        f.move.phase = 'active'; f.move.t = 0;
        events.push({ type: 'swing', move: f.move.name });
        if (sfx) sfx.swing();
      } else if (f.move.phase === 'active') {
        f.move.phase = 'recovery'; f.move.t = 0;
      } else {
        f.move = null;
        f.state = 'idle';
        // A buffered input comes out the moment the fighter is free.
        if (f.buffer) {
          const name = f.buffer.name;
          f.buffer = null;
          startMove(f, name);
          events.push({ type: 'swing-queued', move: name });
        }
      }
    }
    // Attacking fighters do not walk; gravity still applies.
    f.x += f.vx; f.vx *= 0.8;
  } else {
    // Not attacking: walk, jump, block.
    if (intent.block && f.onGround) {
      f.state = 'block';
      f.blockT += 1;
      // Guarding holds position, but a blocked hit still shoves the fighter.
      f.x += f.vx; f.vx *= 0.8;
    } else {
      f.blockT = 0;
      if (intent.jump && f.onGround) {
        f.vy = -11.5; f.onGround = false; f.state = 'jump';
        if (sfx) sfx.jump();
      }
      if (intent.move !== 0 && f.onGround) {
        f.state = 'walk';
        f.vx = intent.move * f.walkSpeed;
      } else if (f.onGround) {
        f.state = 'idle';
        f.vx = 0;
      }
      f.x += f.vx;
      // Attacks: a press now starts the move; a press during recovery queues.
      const want = intent.special && f.meter >= MAX_METER ? 'special'
        : intent.jab ? 'jab' : intent.sweep ? 'sweep' : intent.lunge ? 'lunge' : null;
      if (want) startMove(f, want);
    }
  }

  // Queue an attack pressed while busy (input buffering).
  if (f.move && (intent.jab || intent.sweep || intent.lunge)) {
    const name = intent.jab ? 'jab' : intent.sweep ? 'sweep' : 'lunge';
    f.buffer = { name, t: 0 };
  }

  // Gravity + ground.
  if (!f.onGround) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= 0) { f.y = 0; f.vy = 0; f.onGround = true; if (f.state === 'jump') f.state = 'idle'; }
  }
  f.x = clamp(f.x, STAGE_LEFT + f.width / 2, STAGE_RIGHT - f.width / 2);
  return events;
}

// Keep the two fighters from standing inside each other.
export function separateFighters(a, b) {
  const minDist = (a.width + b.width) / 2 - 6;
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minDist) return;
  const push = (minDist - Math.abs(dx)) / 2;
  const dir = dx >= 0 ? 1 : -1;
  a.x = clamp(a.x - push * dir, STAGE_LEFT + a.width / 2, STAGE_RIGHT - a.width / 2);
  b.x = clamp(b.x + push * dir, STAGE_LEFT + b.width / 2, STAGE_RIGHT - b.width / 2);
}

// Face each other: a fighter always turns toward the opponent.
export function faceOpponent(a, b) {
  a.facing = b.x >= a.x ? 1 : -1;
  b.facing = a.x >= b.x ? 1 : -1;
}

// Resolve one attacker's active hitbox against the defender this frame.
// Returns an event object or null.
export function resolveAttack(att, def, sparks, sfx) {
  const box = activeHitBox(att, GROUND_Y);
  if (!box || att.attackHasHit) return null;
  // A low sweep whiffs clean over a jumping defender.
  if (box.move === 'sweep' && !def.onGround) return null;
  const body = bodyBox(def, GROUND_Y);
  const overlap = box.x0 < body.x1 && box.x1 > body.x0 && box.y0 < body.y1 && box.y1 > body.y0;
  if (!overlap) return null;
  att.attackHasHit = true;
  const d = box.data;
  const contactX = def.facing > 0 ? body.x0 : body.x1;
  const contactY = GROUND_Y - def.height * 0.55;

  const blocking = def.state === 'block' && def.onGround &&
    ((def.facing === 1 && att.x > def.x) || (def.facing === -1 && att.x < def.x));
  if (blocking) {
    def.hp = Math.max(0, def.hp - CHIP_DAMAGE);
    def.meter = Math.min(MAX_METER, def.meter + BLOCK_METER);
    att.meter = Math.min(MAX_METER, att.meter + BLOCK_METER);
    def.vx = def.facing * -1.5;
    spawnBlockSpark(sparks, contactX, contactY, def.colorSoft);
    addFloater(sparks, def.x, GROUND_Y - def.height - 24, 'BLOCK', '#ffffff');
    if (sfx) sfx.block();
    return { type: 'block', attacker: att, defender: def, dmg: CHIP_DAMAGE };
  }

  def.hp = Math.max(0, def.hp - d.dmg);
  def.meter = Math.min(MAX_METER, def.meter + HIT_METER_TAKEN);
  att.meter = Math.min(MAX_METER, att.meter + d.meter);
  def.state = 'hit';
  def.move = null; // a clean hit interrupts whatever the defender was doing
  def.buffer = null;
  def.animT = 0;
  def.flashT = 6;
  def.vx = (def.x >= att.x ? 1 : -1) * d.push;
  def.vy = 0;
  spawnHitSpark(sparks, contactX, contactY, att.color, d.dmg >= 14);
  addFloater(sparks, def.x, GROUND_Y - def.height - 24, `-${d.dmg}`, att.colorSoft);
  if (d.flash) sparks.flash = 12;
  if (d.shake) sparks.shake = Math.max(sparks.shake, d.shake);
  if (sfx) { if (d.dmg >= 14) sfx.heavyHit(); else sfx.hit(); }
  const ko = def.hp <= 0;
  return { type: 'hit', attacker: att, defender: def, dmg: d.dmg, hitstop: d.hitstop, ko };
}

// A fighter in 'hit' recovers after a short stun.
export function stepHitStun(f) {
  if (f.state !== 'hit') return;
  if (f.animT > 11) { f.state = 'idle'; f.animT = 0; }
}

export function endRoundReset(a, b, xA, xB) {
  a.hp = MAX_HP; b.hp = MAX_HP;
  a.meter = 0; b.meter = 0;
  a.x = xA; b.x = xB;
  for (const f of [a, b]) {
    f.y = 0; f.vx = 0; f.vy = 0; f.onGround = true;
    f.state = 'idle'; f.move = null; f.buffer = null;
    f.animT = 0; f.flashT = 0; f.koT = 0;
  }
  faceOpponent(a, b);
}
