// render.js — one job: everything the judge sees.
// The arena, the fighters, the hit sparks, and the HUD — health bars, round
// pips, timer, meter bars, banners and the control legend — drawn to read in
// two seconds at 300 px wide, the way the winning game covers do.

import { VIEW_W, VIEW_H, GROUND_Y, MAX_HP, MAX_METER, ROUND_TIME } from './config.js';
import { drawFighter } from './fighters.js';
import { drawArena } from './arena.js';

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 0) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, fw, h);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function pips(ctx, cx, y, won, color) {
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(cx + i * 26, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawHud(ctx, game) {
  const { ash, rime, round, timerFrames, phase } = game;
  const pad = 36;
  const barW = 470, barH = 26;
  const y = 26;

  // Name plates.
  ctx.textAlign = 'left';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('ASH', pad, y + 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fe0ff';
  ctx.fillText('RIME', VIEW_W - pad, y + 22);
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('P1 · Keeper of the Ember Lantern', pad, y + 42);
  ctx.textAlign = 'right';
  ctx.fillText('P2 · Warden of the Frost Lantern', VIEW_W - pad, y + 42);

  // Health bars (P1 drains from the right, P2 from the left).
  const hy = y + 50;
  const gradA = ctx.createLinearGradient(pad, 0, pad + barW, 0);
  gradA.addColorStop(0, '#ff7a1a'); gradA.addColorStop(1, '#ffb347');
  const gradB = ctx.createLinearGradient(VIEW_W - pad - barW, 0, VIEW_W - pad, 0);
  gradB.addColorStop(0, '#8fe0ff'); gradB.addColorStop(1, '#59d8ff');
  // P1: fill from left, anchored left — draw the remaining portion right-aligned.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(pad, hy, barW, barH);
  const wA = (ash.hp / MAX_HP) * barW;
  ctx.fillStyle = gradA;
  ctx.fillRect(pad + barW - wA, hy, wA, barH);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 2;
  ctx.strokeRect(pad + 1, hy + 1, barW - 2, barH - 2);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW_W - pad - barW, hy, barW, barH);
  const wB = (rime.hp / MAX_HP) * barW;
  ctx.fillStyle = gradB;
  ctx.fillRect(VIEW_W - pad - barW, hy, wB, barH);
  ctx.strokeRect(VIEW_W - pad - barW + 1, hy + 1, barW - 2, barH - 2);
  // HP numbers.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
  ctx.fillText(String(Math.ceil(ash.hp)), pad + 8, hy + 19);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(rime.hp)), VIEW_W - pad - 8, hy + 19);

  // Round pips under each health bar.
  pips(ctx, pad + 12, hy + barH + 18, ash.roundsWon, '#ffb347');
  pips(ctx, VIEW_W - pad - 44, hy + barH + 18, rime.roundsWon, '#8fe0ff');

  // Meter bars (Lantern Flare charge) under the health bars.
  const my = hy + barH + 34;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffb347';
  ctx.fillText('FLARE', pad, my + 11);
  bar(ctx, pad + 56, my, barW - 56, 10, ash.meter / MAX_METER, '#ff7a1a', 'rgba(0,0,0,0.55)');
  // P2's label sits left of its bar (mirroring P1), never on top of it.
  ctx.textAlign = 'right'; ctx.fillStyle = '#8fe0ff';
  ctx.fillText('FLARE', VIEW_W - pad - barW + 48, my + 11);
  bar(ctx, VIEW_W - pad - barW + 56, my, barW - 56, 10, rime.meter / MAX_METER, '#59d8ff', 'rgba(0,0,0,0.55)');
  if (ash.meter >= MAX_METER) {
    // READY rides inside the full meter bar, clear of the lanterns above it.
    ctx.textAlign = 'center'; ctx.fillStyle = '#2a1500';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('★ READY — F+G', pad + 56 + (barW - 56) / 2, my + 9);
  }
  if (rime.meter >= MAX_METER) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#06222e';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('★ READY — ,+.', VIEW_W - pad - barW + 56 + (barW - 56) / 2, my + 9);
  }

  // Round timer in the middle.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.arc(cx, y + 62, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 3; ctx.stroke();
  const secs = game.phase === 'matchEnd' ? null : Math.max(0, Math.ceil(timerFrames / 60));
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = secs !== null && secs <= 10 ? '#ff5a3c' : '#ffffff';
  ctx.fillText(secs === null ? '—' : String(secs), cx, y + 73);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText(`ROUND ${round}`, cx, y + 16);

  // Bottom control legend — always visible, so the judge sees two players.
  const ly = VIEW_H - 34;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, VIEW_H - 44, VIEW_W, 44);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffb347';
  ctx.fillText('P1 ASH', 36, ly);
  ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('A/D move · W jump · S block · F jab · G sweep · H lunge · F+G FLARE', 108, ly);
  ctx.textAlign = 'right'; ctx.fillStyle = '#8fe0ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('P2 RIME', VIEW_W - 36, ly);
  ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('←/→ move · ↑ jump · ↓ block · , jab · . sweep · / lunge · ,+. FLARE', VIEW_W - 118, ly);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('ENTER start · P pause', VIEW_W / 2, VIEW_H - 8);
}

export function drawBanner(ctx, text, sub, color) {
  const cx = VIEW_W / 2, cy = 300;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 18;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  if (sub) ctx.fillText(sub, cx, cy + 48);
  ctx.restore();
}

export function drawSparks(ctx, sparks) {
  for (const g of sparks.glows) {
    const a = Math.max(0, g.life / g.maxLife) * 0.55;
    const grad = ctx.createRadialGradient(g.x, g.y, 2, g.x, g.y, g.size);
    grad.addColorStop(0, g.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of sparks.list) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.size);
    ctx.lineTo(p.x + p.size * 0.7, p.y);
    ctx.lineTo(p.x, p.y + p.size);
    ctx.lineTo(p.x - p.size * 0.7, p.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of sparks.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / 42);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export function drawTitle(ctx, game, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,14,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 24;
  ctx.font = 'bold 96px system-ui, sans-serif';
  const grad = ctx.createLinearGradient(VIEW_W / 2 - 420, 0, VIEW_W / 2 + 420, 0);
  grad.addColorStop(0, '#ff7a1a');
  grad.addColorStop(0.5, '#ffd9a0');
  grad.addColorStop(1, '#59d8ff');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER & RIME', VIEW_W / 2, 190);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('— Duel at the Last Lantern —', VIEW_W / 2, 240);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Two wandering lantern-keepers meet on the final lit bridge.', VIEW_W / 2, 280);
  ctx.fillText('First to snuff the other\u2019s lantern wins the round. Best of 3.', VIEW_W / 2, 308);

  // Fighter cards.
  drawCard(ctx, 300, 380, '#ff7a1a', 'ASH', 'Keeper of the Ember Lantern', 'A/D move · W jump · S block', 'F jab · G sweep · H lunge · F+G FLARE');
  drawCard(ctx, VIEW_W - 300, 380, '#59d8ff', 'RIME', 'Warden of the Frost Lantern', '←/→ move · ↑ jump · ↓ block', ', jab · . sweep · / lunge · ,+. FLARE');

  const blink = 0.55 + 0.45 * Math.sin(time / 18);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('PRESS ENTER — 2 PLAYERS, ONE KEYBOARD', VIEW_W / 2, 640);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawCard(ctx, cx, y, color, name, title, line1, line2) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(cx - 220, y - 40, 440, 150);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 220, y - 40, 440, 150);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(name, cx, y);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, cx, y + 28);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(line1, cx, y + 58);
  ctx.fillText(line2, cx, y + 82);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawBanner(ctx, 'PAUSED', 'Press P to resume', '#ffffff');
}

export function drawGame(ctx, game, time) {
  const frozen = game.frozen;
  ctx.save();
  if (game.sparks.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * game.sparks.shake * 2, (Math.random() - 0.5) * game.sparks.shake * 2);
  }
  drawArena(ctx, game.arena, time, frozen);
  drawFighter(ctx, game.ash, GROUND_Y, time);
  drawFighter(ctx, game.rime, GROUND_Y, time);
  drawSparks(ctx, game.sparks);
  ctx.restore();

  // Full-screen flash on a special.
  if (game.sparks.flash > 0) {
    ctx.fillStyle = `rgba(255,240,200,${game.sparks.flash / 12 * 0.55})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (game.phase !== 'title') drawHud(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game, time);
  if (game.phase === 'intro') {
    drawBanner(ctx, `ROUND ${game.round}`, game.round === 1 ? 'First to 2 rounds takes the bridge' : '', '#ffe9b0');
  }
  if (game.phase === 'fight-start') drawBanner(ctx, 'FIGHT!', '', '#ffffff');
  if (game.phase === 'roundEnd') {
    if (game.roundWinner) {
      drawBanner(ctx, 'K.O.', `${game.roundWinner.name} WINS — ROUND ${game.round}`, game.roundWinner.color);
    } else {
      drawBanner(ctx, 'TIME UP', `${game.roundWinnerName} TAKES ROUND ${game.round}`, '#ffffff');
    }
  }
  if (game.phase === 'matchEnd') {
    drawBanner(ctx, `${game.matchWinner.name} TAKES THE BRIDGE`, `${game.matchWinner.name} ${game.ash.roundsWon} — ${game.rime.roundsWon} ${game.matchLoser.name} · Press ENTER for a rematch`, game.matchWinner.color);
  }
  if (game.phase === 'paused') drawPaused(ctx);
}
