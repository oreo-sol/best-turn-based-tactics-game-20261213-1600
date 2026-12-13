// Tidebreak at Tanjung Priok — bootstrap: canvas setup, the game loop, enemy
// phase stepping, and wiring input to the game. One job: run the game.

import { createGame, startMission, rebuildTurnOrder, aliveSide } from './state.js';
import { BOARD_X, BOARD_Y, drawTitle, drawBrief, drawBattle, drawUpgrade, drawVictory, drawDefeat } from './render.js';
import { handleBattleClick, handleBattleKey, handleUpgradeClick, handleTitleClick, handleBriefClick, checkMissionEnd, pickUpgrade } from './input.js';
import { takeEnemyTurn } from './ai.js';
import { applyShotPreset } from './shots.js';
import { playVictory, playDefeat, toggleMute } from './audio.js';
import { TILE } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = 1280 * dpr;
  canvas.height = 800 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1');

const game = createGame(seed);

// Exposed for automated playtests (and curious players in the console).
window.__game = game;

let lastEnemyStep = 0;
let victoryPlayed = false;
let defeatPlayed = false;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// Enemies act one at a time, 450 ms apart, so the player can watch the raid.
// When the queue empties, a new round starts and every unit gets its move
// and action back.
function stepEnemyPhase(now) {
  if (game.phase !== 'enemy' || !game.aiBusy) return;
  if (now - lastEnemyStep < 450) return;
  lastEnemyStep = now;
  const unit = game.enemyQueue.shift();
  if (unit && unit.alive) {
    takeEnemyTurn(game, unit);
    checkMissionEnd(game);
    if (game.screen !== 'battle') { game.aiBusy = false; return; }
  }
  if (!game.enemyQueue.length) {
    game.aiBusy = false;
    game.phase = 'player';
    for (const u of game.units) {
      if (!u.alive) continue;
      u.moved = false;
      u.acted = false;
      u.shielded = false;
    }
    game.round++;
    rebuildTurnOrder(game);
    game.turnIndex = 0;
    game.selectedId = null;
    announce(`Round ${game.round} — your turn.`);
  }
}

function frame(now) {
  stepEnemyPhase(now);
  ctx.clearRect(0, 0, 1280, 800);
  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'brief') drawBrief(ctx, game);
  else if (game.screen === 'battle') drawBattle(ctx, game);
  else if (game.screen === 'upgrade') drawUpgrade(ctx, game);
  else if (game.screen === 'victory') {
    drawVictory(ctx, game);
    if (!victoryPlayed) { victoryPlayed = true; playVictory(); }
  } else if (game.screen === 'defeat') {
    drawDefeat(ctx, game);
    if (!defeatPlayed) { defeatPlayed = true; playDefeat(); }
  }
  requestAnimationFrame(frame);
}

canvas.addEventListener('click', (e) => {
  if (game.screen === 'title') handleTitleClick(game, canvas, e);
  else if (game.screen === 'brief') handleBriefClick(game, canvas, e);
  else if (game.screen === 'battle') handleBattleClick(game, canvas, e);
  else if (game.screen === 'upgrade') handleUpgradeClick(game, canvas, e);
});

canvas.addEventListener('mousemove', (e) => {
  if (game.screen !== 'battle') return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (e.clientX - rect.left) * scaleX;
  const py = (e.clientY - rect.top) * scaleY;
  const tx = Math.floor((px - BOARD_X) / TILE);
  const ty = Math.floor((py - BOARD_Y) / TILE);
  if (tx >= 0 && tx < 12 && ty >= 0 && ty < 9) {
    game.hovered = { x: tx, y: ty };
    game.hoverTargetId = null;
    for (const u of game.units) {
      if (u.alive && u.x === tx && u.y === ty) game.hoverTargetId = u.id;
    }
  } else {
    game.hovered = null;
    game.hoverTargetId = null;
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { toggleMute(); return; }
  if (e.key === 'r' || e.key === 'R') {
    if (game.screen === 'victory' || game.screen === 'defeat') {
      const fresh = createGame(seed);
      for (const k of Object.keys(game)) delete game[k];
      Object.assign(game, fresh);
      game.screen = 'title';
      victoryPlayed = false;
      defeatPlayed = false;
    }
    return;
  }
  if (game.screen === 'battle') handleBattleKey(game, e.key);
  if (game.screen === 'upgrade' && ['1', '2', '3'].includes(e.key)) {
    pickUpgrade(game, Number(e.key) - 1);
  }
});

// Screenshot presets (?shot=...) render a staged state of the real game.
if (shot) {
  applyShotPreset(game, shot);
} else {
  game.screen = 'title';
}

requestAnimationFrame(frame);
