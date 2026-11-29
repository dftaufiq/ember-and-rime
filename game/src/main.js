// main.js — one job: the game loop and the state machine.
// Title -> round intro -> fight -> round end -> next round / match end, plus
// pause and rematch. Owns the clock (hitstop, timer, banners) and hands every
// drawing decision to render.js and every hit decision to combat.js.

import {
  VIEW_W, VIEW_H, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, MAX_HP,
  KEYS, clamp,
} from './config.js';
import { createFighter, resetFighterForRound } from './fighters.js';
import { KeyboardInput, readPlayerIntent } from './input.js';
import {
  createSparks, stepFighter, separateFighters, resolveAttack,
  stepHitStun, updateSparks, endRoundReset, faceOpponent,
} from './combat.js';
import { createArena } from './arena.js';
import { drawGame } from './render.js';
import { Sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7');

export const game = {
  ash: createFighter('ash', 420),
  rime: createFighter('rime', 860),
  arena: createArena(seed),
  sparks: createSparks(),
  phase: 'title', // title | intro | fight-start | fight | roundEnd | matchEnd | paused
  phaseT: 0,
  round: 1,
  timerFrames: ROUND_TIME * 60,
  hitstop: 0,
  roundWinner: null,
  roundWinnerName: '',
  matchWinner: null,
  matchLoser: null,
  frozen: false, // screenshot mode: render one frozen frame, never advance
  time: 0,
};

const input = new KeyboardInput();
const sfx = new Sfx();
input.onFirstGesture = () => sfx.unlock();

function startMatch() {
  game.ash.roundsWon = 0;
  game.rime.roundsWon = 0;
  startRound(1);
  sfx.round();
}

function startRound(n) {
  game.round = n;
  game.timerFrames = ROUND_TIME * 60;
  game.roundWinner = null;
  game.roundWinnerName = '';
  endRoundReset(game.ash, game.rime, 420, 860);
  game.sparks.list.length = 0;
  game.sparks.floaters.length = 0;
  game.phase = 'intro';
  game.phaseT = 0;
}

function endRound(winner) {
  game.roundWinner = winner;
  game.roundWinnerName = winner ? winner.name : '';
  if (winner) {
    winner.roundsWon += 1;
    winner.state = 'win';
    winner.animT = 0;
  }
  const loser = winner === game.ash ? game.rime : game.ash;
  if (winner) { loser.state = 'ko'; loser.koT = 0; }
  game.phase = 'roundEnd';
  game.phaseT = 0;
  sfx.ko();
}

function endMatch(winner) {
  game.matchWinner = winner;
  game.matchLoser = winner === game.ash ? game.rime : game.ash;
  game.phase = 'matchEnd';
  game.phaseT = 0;
}

function stepFight() {
  const i1 = readPlayerIntent(input, KEYS.p1);
  const i2 = readPlayerIntent(input, KEYS.p2);
  faceOpponent(game.ash, game.rime);
  stepFighter(game.ash, i1, 1, sfx);
  stepFighter(game.rime, i2, 1, sfx);
  separateFighters(game.ash, game.rime);
  stepHitStun(game.ash);
  stepHitStun(game.rime);

  // Resolve hits both ways; a clean hit freezes the action (hitstop).
  let stop = 0;
  for (const [att, def] of [[game.ash, game.rime], [game.rime, game.ash]]) {
    const ev = resolveAttack(att, def, game.sparks, sfx);
    if (ev && ev.type === 'hit') {
      stop = Math.max(stop, ev.hitstop);
      if (ev.ko) { endRound(att); return; }
    }
  }
  if (stop > 0) game.hitstop = Math.max(game.hitstop, stop);

  // Round timer.
  game.timerFrames -= 1;
  if (game.timerFrames <= 0) {
    game.timerFrames = 0;
    const winner = game.ash.hp === game.rime.hp ? null
      : game.ash.hp > game.rime.hp ? game.ash : game.rime;
    if (winner) endRound(winner);
    else { // exact tie: replay the round
      startRound(game.round);
    }
  }
}

function frame() {
  game.time += 1;
  input.endFrame(game.time);

  if (game.phase === 'title') {
    if (input.wasPressed(KEYS.start)) startMatch();
  } else if (game.phase === 'intro') {
    game.phaseT += 1;
    if (game.phaseT > 75) { game.phase = 'fight-start'; game.phaseT = 0; }
  } else if (game.phase === 'fight-start') {
    game.phaseT += 1;
    if (game.phaseT > 40) { game.phase = 'fight'; game.phaseT = 0; }
  } else if (game.phase === 'fight') {
    if (input.wasPressed(KEYS.pause)) { game.phase = 'paused'; game.phaseT = 0; }
    else if (game.hitstop > 0) { game.hitstop -= 1; }
    else stepFight();
  } else if (game.phase === 'paused') {
    if (input.wasPressed(KEYS.pause) || input.wasPressed(KEYS.start)) { game.phase = 'fight'; }
  } else if (game.phase === 'roundEnd') {
    game.phaseT += 1;
    updateSparks(game.sparks);
    if (game.phaseT > 150) {
      if (game.roundWinner && game.roundWinner.roundsWon >= ROUNDS_TO_WIN) endMatch(game.roundWinner);
      else startRound(game.round + 1);
    }
  } else if (game.phase === 'matchEnd') {
    game.phaseT += 1;
    updateSparks(game.sparks);
    if (input.wasPressed(KEYS.start) && game.phaseT > 30) startMatch();
  }

  updateSparks(game.sparks);
  resize();
  drawGame(ctx, game, game.time);
  requestAnimationFrame(frame);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.floor(w * dpr), ch = Math.floor(h * dpr);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw; canvas.height = ch;
  }
  const scale = Math.min(cw / VIEW_W, ch / VIEW_H);
  ctx.setTransform(scale, 0, 0, scale, (cw - VIEW_W * scale) / 2, (ch - VIEW_H * scale) / 2);
}

// Exposed for local play-testing only (read by the CDP driver, never by the game).
window.__emberRime = game;

// Screenshot mode: freeze on a preset scene (?shot=clash|ranges|ko|rematch).
const shot = params.get('shot');
if (shot && applyShot(game, shot)) {
  resize();
  drawGame(ctx, game, 0);
  document.title = `EMBER & RIME — shot: ${shot}`;
} else {
  resize();
  requestAnimationFrame(frame);
}
