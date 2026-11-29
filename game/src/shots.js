// shots.js — one job: the four screenshot scenes.
// Each shot is a deterministic preset of the live game state — positions,
// health, meter, poses, sparks — rendered by the game's own draw code, so
// every screenshot is a real render of the game, never edited or composited.
// ?shot=clash|ranges|ko|rematch (and &seed=N for the ambient particles).

import { GROUND_Y, MAX_METER } from './config.js';
import { startMove } from './fighters.js';
import { spawnHitSpark, addFloater } from './combat.js';

function placeForFight(game, ax, rx, aHp, rHp, aMeter, rMeter, round, secs) {
  game.phase = 'fight';
  game.round = round;
  game.timerFrames = secs * 60;
  game.ash.x = ax; game.rime.x = rx;
  game.ash.hp = aHp; game.rime.hp = rHp;
  game.ash.meter = aMeter; game.rime.meter = rMeter;
  game.ash.y = 0; game.rime.y = 0;
  game.ash.onGround = true; game.rime.onGround = true;
  game.ash.state = 'idle'; game.rime.state = 'idle';
  game.ash.move = null; game.rime.move = null;
  game.ash.facing = 1; game.rime.facing = -1;
  game.ash.animT = 20; game.rime.animT = 34;
  game.frozen = true;
}

export function applyShot(game, name) {
  const g = game;
  if (name === 'clash') {
    // COVER: mid-fight clash — Ash's lunge meets Rime's thrust, one big spark
    // at the contact point, both health bars mid-fight, meters charging.
    placeForFight(g, 480, 760, 72, 85, 62, 78, 1, 47);
    startMove(g.ash, 'lunge');
    g.ash.move.phase = 'active'; g.ash.move.t = 2;
    startMove(g.rime, 'lunge');
    g.rime.move.phase = 'active'; g.rime.move.t = 2;
    const cx = 620, cy = GROUND_Y - 110;
    spawnHitSpark(g.sparks, cx, cy, '#ffb347', true);
    spawnHitSpark(g.sparks, cx - 8, cy + 10, '#8fe0ff', false);
    addFloater(g.sparks, 620, 330, '-14', '#ffb347');
    return true;
  }
  if (name === 'ranges') {
    // Moves with ranges + a block that reads: Rime at full lunge extension
    // against Ash's guard shimmer and BLOCK flash.
    placeForFight(g, 480, 730, 88, 94, 45, 70, 2, 38);
    startMove(g.rime, 'lunge');
    g.rime.move.phase = 'active'; g.rime.move.t = 3;
    g.ash.state = 'block';
    g.ash.blockT = 14;
    addFloater(g.sparks, 480, GROUND_Y - 190, 'BLOCK', '#ffffff');
    return true;
  }
  if (name === 'ko') {
    // A round ending with a winner: K.O. banner, Rime slumped with her lantern
    // dark, Ash in a victory pose, round pip filled, Rime's bar at zero.
    placeForFight(g, 520, 780, 64, 0, 80, 30, 1, 12);
    g.phase = 'roundEnd';
    g.ash.state = 'win';
    g.ash.roundsWon = 1;
    g.rime.state = 'ko';
    g.rime.hp = 0;
    g.roundWinner = g.ash;
    g.roundWinnerName = 'ASH';
    spawnHitSpark(g.sparks, 780, GROUND_Y - 12, '#9aa5b1', false);
    return true;
  }
  if (name === 'rematch') {
    // Match point / match end: the bridge is taken, final score, both names,
    // and the control legend — rounds, match structure, two-player controls.
    placeForFight(g, 460, 820, 41, 0, 100, 55, 3, 60);
    g.phase = 'matchEnd';
    g.ash.state = 'win';
    g.ash.roundsWon = 2;
    g.rime.roundsWon = 1;
    g.rime.state = 'ko';
    g.rime.hp = 0;
    g.matchWinner = g.ash;
    g.matchLoser = g.rime;
    spawnHitSpark(g.sparks, 820, GROUND_Y - 12, '#9aa5b1', false);
    return true;
  }
  return false;
}

export const SHOT_NAMES = ['clash', 'ranges', 'ko', 'rematch'];
