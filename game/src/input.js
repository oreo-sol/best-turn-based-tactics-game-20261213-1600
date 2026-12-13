// Tidebreak at Tanjung Priok — input: mouse clicks and keyboard, mapped onto
// board tiles and panel buttons. One job: turn pointer and key events into
// game actions, nothing else.

import { BOARD_X, BOARD_Y, PANEL_X, PANEL_W, END_TURN_BUTTON } from './render.js';
import { TILE, BOARD_COLS, BOARD_ROWS, MISSIONS, UPGRADES } from './config.js';
import { reachableTiles, attackableTiles, previewAttack, resolveAttack, healAlly, blastCharge } from './combat.js';
import { unitAt, selectedUnit, aliveSide, startMission, endPlayerPhase, pushLog, showMessage, currentTurnUnit } from './state.js';
import { playSelect, playMove, playShoot, playMiss, playHit, playHeal, playBlast, playTurn, toggleMute } from './audio.js';

function tileFromEvent(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (e.clientX - rect.left) * scaleX;
  const py = (e.clientY - rect.top) * scaleY;
  const tx = Math.floor((px - BOARD_X) / TILE);
  const ty = Math.floor((py - BOARD_Y) / TILE);
  if (tx < 0 || tx >= BOARD_COLS || ty < 0 || ty >= BOARD_ROWS) return null;
  return { x: tx, y: ty };
}

function panelPoint(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
}

export function handleBattleClick(game, canvas, e) {
  if (game.phase !== 'player') return;
  const pt = panelPoint(canvas, e);
  // End Turn button.
  if (pt.x >= END_TURN_BUTTON.x && pt.x <= END_TURN_BUTTON.x + END_TURN_BUTTON.w
    && pt.y >= END_TURN_BUTTON.y && pt.y <= END_TURN_BUTTON.y + END_TURN_BUTTON.h) {
    endPlayerPhase(game);
    playTurn();
    return;
  }
  const tile = tileFromEvent(canvas, e);
  if (!tile) return;
  const clicked = unitAt(game, tile.x, tile.y);
  const sel = selectedUnit(game);
  if (clicked && clicked.side === 'player' && clicked !== sel) {
    // The Medic heals a hurt ally by clicking them; anyone else is selected.
    if (sel && sel.cls === 'medic' && !sel.acted && clicked.hp < clicked.maxHp) {
      healAlly(game, sel, clicked);
      playHeal();
      return;
    }
    game.selectedId = clicked.id;
    playSelect();
    return;
  }
  if (!sel) return;
  if (clicked && clicked.side === 'enemy') {
    if (sel.acted) { pushLog(game, `${sel.name} has already acted this turn.`); return; }
    if (sel.cls === 'medic') { pushLog(game, 'The Medic heals allies — click an ally to dress their wounds.'); return; }
    const pv = previewAttack(game, sel, clicked);
    if (!pv) { pushLog(game, `${clicked.name} is out of range (range ${sel.range}). Move closer first.`); return; }
    const res = resolveAttack(game, sel, clicked);
    if (res) {
      if (res.hit) playHit(); else playMiss();
      if (!clicked.alive) showMessage(game, `${clicked.name} is down!`);
      checkMissionEnd(game);
    }
    return;
  }
  if (clicked && clicked.side === 'player') return;
  // Empty tile: move if reachable.
  if (sel.moved) { pushLog(game, `${sel.name} has already moved this turn.`); return; }
  const reach = reachableTiles(game, sel);
  if (reach.has(`${tile.x},${tile.y}`)) {
    sel.x = tile.x;
    sel.y = tile.y;
    sel.moved = true;
    playMove();
  }
}

export function handleBattleKey(game, key) {
  if (key === 'Enter' && game.phase === 'player') {
    endPlayerPhase(game);
    playTurn();
  }
  if (key === 'Escape') game.selectedId = null;
  const sel = selectedUnit(game);
  if (!sel) return;
  if (key === 'a' || key === 'A') useAbility(game, sel);
}

export function useAbility(game, unit) {
  if (!unit.ability || unit.acted) return;
  const ab = unit.ability.id;
  if (ab === 'shieldwall') {
    unit.shielded = true;
    unit.acted = true;
    pushLog(game, `${unit.name} raises Shield Wall — +2 defence until next turn.`);
    playSelect();
    return;
  }
  if (ab === 'deadeye') {
    unit.deadeye = true;
    unit.acted = true;
    pushLog(game, `${unit.name} takes Deadeye aim — next shot +20 hit, +2 damage.`);
    playSelect();
    return;
  }
  if (ab === 'dressing') {
    const allies = aliveSide(game, 'player').filter((a) => a.hp < a.maxHp);
    if (!allies.length) { pushLog(game, 'No ally needs dressing right now.'); return; }
    allies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    healAlly(game, unit, allies[0]);
    playHeal();
    return;
  }
  if (ab === 'blast') {
    const foes = aliveSide(game, 'enemy');
    if (!foes.length) return;
    foes.sort((a, b) => {
      const da = Math.abs(a.x - unit.x) + Math.abs(a.y - unit.y);
      const db = Math.abs(b.x - unit.x) + Math.abs(b.y - unit.y);
      return da - db;
    });
    const target = foes[0];
    if (Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y) > unit.range + 1) {
      pushLog(game, 'No raider close enough for a Blast Charge.');
      return;
    }
    blastCharge(game, unit, target);
    playBlast();
    checkMissionEnd(game);
  }
}

// After every kill, check whether the mission or the campaign is over.
export function checkMissionEnd(game) {
  const foes = aliveSide(game, 'enemy').length;
  const friends = aliveSide(game, 'player').length;
  if (friends === 0) {
    game.screen = 'defeat';
    return;
  }
  if (foes === 0) {
    if (game.missionIndex + 1 < MISSIONS.length) {
      game.screen = 'upgrade';
      pushLog(game, `${game.mission.name} clear!`);
    } else {
      game.screen = 'victory';
    }
  }
}

export function handleUpgradeClick(game, canvas, e) {
  const pt = panelPoint(canvas, e);
  let y = 320;
  for (let i = 0; i < UPGRADES.length; i++) {
    if (pt.x >= 340 && pt.x <= 940 && pt.y >= y && pt.y <= y + 64) {
      pickUpgrade(game, i);
      return;
    }
    y += 80;
  }
}

export function pickUpgrade(game, i) {
  const up = UPGRADES[i];
  if (!up) return;
  game.upgradesTaken.push(up.id);
  pushLog(game, `Upgrade taken: ${up.name}.`);
  startMission(game, game.missionIndex + 1);
}

export function handleTitleClick(game, canvas, e) {
  const pt = panelPoint(canvas, e);
  const b = game.titleButton;
  if (b && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
    game.screen = 'brief';
    playTurn();
  }
}

export function handleBriefClick(game, canvas, e) {
  const pt = panelPoint(canvas, e);
  const b = game.briefButton;
  if (b && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
    startMission(game, game.missionIndex);
    playTurn();
  }
}
