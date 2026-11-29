// arena.js — one job: the stage.
// The lantern bridge over a night sea: wooden planks, paper lanterns strung
// overhead, dark water below. Drawn to stay dark so the fighters and the hit
// sparks always read (criterion 4: a stage that never fights the sprites).

import { VIEW_W, VIEW_H, GROUND_Y, STAGE_LEFT, STAGE_RIGHT, mulberry32 } from './config.js';

export function createArena(seed) {
  const rand = mulberry32(seed);
  const lanterns = [];
  for (let i = 0; i < 9; i++) {
    lanterns.push({
      x: 110 + i * 135 + rand() * 30,
      y: 178 + (i % 2) * 52 + rand() * 18, // two sagging rows, below the HUD
      r: 17 + rand() * 9,
      warm: rand() > 0.45,
      sway: rand() * Math.PI * 2,
    });
  }
  const embers = [];
  for (let i = 0; i < 46; i++) {
    embers.push({
      x: rand() * VIEW_W, y: 120 + rand() * 560,
      s: 1 + rand() * 2.2, v: 0.12 + rand() * 0.35,
      warm: rand() > 0.5, ph: rand() * Math.PI * 2,
    });
  }
  const stars = [];
  for (let i = 0; i < 70; i++) {
    stars.push({ x: rand() * VIEW_W, y: rand() * 260, r: 0.6 + rand() * 1.1, tw: rand() * Math.PI * 2 });
  }
  // Three big sky lanterns drifting above the bridge — they fill the mid-sky
  // so the frame never feels empty behind the fighters.
  const skyLanterns = [
    { x: 300, y: 300, r: 15, warm: true, ph: 0 },
    { x: 980, y: 262, r: 18, warm: true, ph: 2.1 },
    { x: 640, y: 214, r: 12, warm: false, ph: 4.2 },
  ];
  return { lanterns, embers, stars, skyLanterns, seed };
}

export function drawArena(ctx, arena, time, frozen) {
  const t = frozen ? 0 : time;
  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0a0e1e');
  sky.addColorStop(0.55, '#141a2e');
  sky.addColorStop(1, '#0b101f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars.
  for (const s of arena.stars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t / 40 + s.tw);
    ctx.fillStyle = '#cfe4ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon glow, upper right — clear of both health bars.
  const moon = ctx.createRadialGradient(1080, 195, 8, 1080, 195, 130);
  moon.addColorStop(0, 'rgba(230,238,255,0.5)');
  moon.addColorStop(0.25, 'rgba(200,215,255,0.12)');
  moon.addColorStop(1, 'rgba(200,215,255,0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1080, 195, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8efff';
  ctx.beginPath(); ctx.arc(1080, 195, 26, 0, Math.PI * 2); ctx.fill();

  // Distant hills on the horizon, so the sky has a floor behind the bridge.
  ctx.fillStyle = '#0d1526';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y - 40);
  ctx.quadraticCurveTo(220, GROUND_Y - 120, 480, GROUND_Y - 52);
  ctx.quadraticCurveTo(760, GROUND_Y - 140, 1000, GROUND_Y - 60);
  ctx.quadraticCurveTo(1160, GROUND_Y - 100, VIEW_W, GROUND_Y - 48);
  ctx.lineTo(VIEW_W, GROUND_Y);
  ctx.lineTo(0, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  // A far pagoda silhouette on the right hill.
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(1050, GROUND_Y - 118, 60, 70);
  ctx.beginPath(); ctx.moveTo(1040, GROUND_Y - 118); ctx.lineTo(1080, GROUND_Y - 142); ctx.lineTo(1120, GROUND_Y - 118); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1046, GROUND_Y - 142); ctx.lineTo(1080, GROUND_Y - 160); ctx.lineTo(1114, GROUND_Y - 142); ctx.closePath(); ctx.fill();

  // The night sea below the bridge.
  const sea = ctx.createLinearGradient(0, GROUND_Y + 40, 0, VIEW_H);
  sea.addColorStop(0, '#0d1a2b');
  sea.addColorStop(1, '#05080f');
  ctx.fillStyle = sea;
  ctx.fillRect(0, GROUND_Y + 40, VIEW_W, VIEW_H - GROUND_Y - 40);
  ctx.strokeStyle = 'rgba(110,170,220,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = GROUND_Y + 62 + i * 18;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 32) {
      const yy = y + Math.sin(x / 90 + t / 30 + i * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Lantern strings overhead (sagging between the two rows of lanterns).
  ctx.strokeStyle = 'rgba(30,26,20,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(40, 142); ctx.quadraticCurveTo(VIEW_W / 2, 222, VIEW_W - 40, 142); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(120, 194); ctx.quadraticCurveTo(VIEW_W / 2, 272, VIEW_W - 120, 194); ctx.stroke();
  // Drifting sky lanterns.
  for (const S of arena.skyLanterns) {
    const sx = S.x + Math.sin(t / 60 + S.ph) * 10;
    const sy = S.y + Math.sin(t / 80 + S.ph) * 6;
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, S.r * 3);
    const col = S.warm ? '255,150,50' : '110,210,255';
    glow.addColorStop(0, `rgba(${col},0.45)`);
    glow.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy, S.r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = S.warm ? '#ff9a2e' : '#7fd8ff';
    ctx.beginPath(); ctx.ellipse(sx, sy, S.r * 0.72, S.r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = S.warm ? '#ffd9a0' : '#d8f4ff';
    ctx.beginPath(); ctx.ellipse(sx, sy, S.r * 0.4, S.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const L of arena.lanterns) {
    const sway = Math.sin(t / 55 + L.sway) * 4;
    const lx = L.x + sway, ly = L.y;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, L.r * 3.2);
    const col = L.warm ? '255,150,50' : '110,210,255';
    glow.addColorStop(0, `rgba(${col},0.5)`);
    glow.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, L.r * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = L.warm ? '#ff9a2e' : '#7fd8ff';
    ctx.beginPath(); ctx.ellipse(lx, ly, L.r * 0.72, L.r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = L.warm ? '#ffd9a0' : '#d8f4ff';
    ctx.beginPath(); ctx.ellipse(lx, ly, L.r * 0.4, L.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1c10';
    ctx.fillRect(lx - 5, ly - L.r - 5, 10, 5);
    ctx.fillRect(lx - 5, ly + L.r, 10, 5);
  }

  // The bridge: planks, posts, ropes.
  ctx.fillStyle = '#241a12';
  ctx.fillRect(STAGE_LEFT - 26, GROUND_Y, STAGE_RIGHT - STAGE_LEFT + 52, 26);
  for (let x = STAGE_LEFT - 26; x < STAGE_RIGHT + 26; x += 34) {
    ctx.fillStyle = (Math.floor(x / 34) % 2 === 0) ? '#3a2c1c' : '#33271a';
    ctx.fillRect(x, GROUND_Y, 32, 24);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.strokeRect(x + 0.5, GROUND_Y + 0.5, 32, 24);
  }
  // Support beams down into the sea, and lantern light reflected on the water.
  ctx.fillStyle = '#1d150e';
  for (const bx of [220, 640, 1060]) {
    ctx.fillRect(bx - 8, GROUND_Y + 26, 16, 60);
  }
  ctx.globalAlpha = 0.12;
  for (const rx of [150, 640, 1130]) {
    const rg = ctx.createLinearGradient(0, GROUND_Y + 30, 0, VIEW_H);
    rg.addColorStop(0, '#ff9a2e');
    rg.addColorStop(1, 'rgba(255,154,46,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(rx - 6, GROUND_Y + 30, 12, VIEW_H - GROUND_Y - 30);
  }
  ctx.globalAlpha = 1;
  // Rope rails.
  ctx.strokeStyle = '#6b543a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(STAGE_LEFT - 26, GROUND_Y - 46); ctx.lineTo(STAGE_RIGHT + 26, GROUND_Y - 46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(STAGE_LEFT - 26, GROUND_Y - 22); ctx.lineTo(STAGE_RIGHT + 26, GROUND_Y - 22); ctx.stroke();
  // Posts with small lanterns at the bridge ends.
  for (const px of [STAGE_LEFT - 14, STAGE_RIGHT + 14]) {
    ctx.fillStyle = '#2c2115';
    ctx.fillRect(px - 6, GROUND_Y - 64, 12, 64);
    const warm = px < VIEW_W / 2;
    const glow = ctx.createRadialGradient(px, GROUND_Y - 74, 2, px, GROUND_Y - 74, 44);
    glow.addColorStop(0, warm ? 'rgba(255,150,50,0.55)' : 'rgba(110,210,255,0.55)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, GROUND_Y - 74, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = warm ? '#ff9a2e' : '#7fd8ff';
    ctx.beginPath(); ctx.arc(px, GROUND_Y - 74, 11, 0, Math.PI * 2); ctx.fill();
  }

  // Drifting embers and frost motes.
  for (const e of arena.embers) {
    const yy = e.y - (frozen ? 0 : (t * e.v) % 560);
    const y = yy < 100 ? yy + 560 : yy;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t / 30 + e.ph));
    ctx.fillStyle = e.warm ? '#ff9a3c' : '#8fe0ff';
    ctx.beginPath(); ctx.arc(e.x, y, e.s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
