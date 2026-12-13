// Tidebreak at Tanjung Priok — game state: builds missions, tracks units, turns,
// rounds and the campaign. One job: the facts of the game, no drawing, no input.

import { BOARD_COLS, BOARD_ROWS, TERRAIN, MISSIONS, PLAYER_CLASSES, ENEMY_KINDS } from './config.js';

let nextUnitId = 1;

// A deterministic little RNG so ?shot= states render the same every time.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function parseMap(rows) {
  const grid = [];
  for (let y = 0; y < BOARD_ROWS; y++) {
    const row = [];
    for (let x = 0; x < BOARD_COLS; x++) {
      const ch = (rows[y] || '')[x] || '.';
      row.push(ch === '~' ? TERRAIN.WATER : ch === '#' ? TERRAIN.CRATE : ch === '^' ? TERRAIN.HIGH : TERRAIN.DOCK);
    }
    grid.push(row);
  }
  return grid;
}

export function makeUnit(side, spec, x, y) {
  const def = side === 'player' ? PLAYER_CLASSES[spec.cls] : ENEMY_KINDS[spec.kind];
  const unit = {
    id: nextUnitId++,
    side,
    cls: side === 'player' ? spec.cls : spec.kind,
    name: def.name,
    short: def.short,
    color: def.color,
    dark: def.dark,
    x, y,
    hp: def.hp, maxHp: def.hp,
    move: def.move, range: def.range, dmg: def.dmg,
    initiative: def.initiative,
    ability: side === 'player' ? def.ability : null,
    blurb: def.blurb || '',
    moved: false, acted: false,
    shielded: false, deadeye: false,
    alive: true,
  };
  return unit;
}

export function createGame(seed = 1) {
  return {
    screen: 'title', // title | brief | battle | upgrade | victory | defeat
    missionIndex: 0,
    mission: null,
    grid: null,
    units: [],
    turnOrder: [],
    turnIndex: 0,
    round: 1,
    phase: 'player', // player | enemy
    selectedId: null,
    hovered: null, // {x, y}
    hoverTargetId: null,
    log: [],
    rng: makeRng(seed),
    seed,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    upgradesTaken: [],
    message: null, // banner text shown centre-screen
    messageUntil: 0,
    enemyQueue: [], // units the AI still has to move this phase
    aiBusy: false,
    stats: { damageDealt: 0, damageTaken: 0, heals: 0 },
    titleButton: null, // set by the title screen when it draws its button
    briefButton: null, // set by the mission brief when it draws its button
  };
}

export function startMission(game, index) {
  const def = MISSIONS[index];
  game.missionIndex = index;
  game.mission = def;
  game.grid = parseMap(def.map);
  game.units = [];
  nextUnitId = 1;
  // Carry upgrades forward: re-apply them to fresh units.
  const upgrades = game.upgradesTaken;
  for (const p of def.players) {
    const u = makeUnit('player', p, p.x, p.y);
    applyUpgrades(u, upgrades);
    game.units.push(u);
  }
  for (const e of def.enemies) game.units.push(makeUnit('enemy', e, e.x, e.y));
  game.round = 1;
  game.phase = 'player';
  game.selectedId = null;
  game.hovered = null;
  game.hoverTargetId = null;
  game.log = [];
  game.enemyQueue = [];
  game.aiBusy = false;
  rebuildTurnOrder(game);
  game.turnIndex = 0;
  game.screen = 'battle';
  pushLog(game, `${def.name} — defeat all ${def.enemies.length} raiders.`);
}

export function applyUpgrades(unit, upgrades) {
  for (const id of upgrades) {
    if (id === 'sharpen') unit.dmg += 1;
    if (id === 'boots') unit.move += 1;
    if (id === 'vests') { unit.maxHp += 4; unit.hp += 4; }
  }
}

export function rebuildTurnOrder(game) {
  game.turnOrder = game.units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.initiative - a.initiative || a.id - b.id);
}

export function unitAt(game, x, y) {
  return game.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function selectedUnit(game) {
  return game.units.find((u) => u.id === game.selectedId) || null;
}

export function aliveSide(game, side) {
  return game.units.filter((u) => u.alive && u.side === side);
}

export function pushLog(game, text) {
  game.log.unshift(text);
  if (game.log.length > 6) game.log.length = 6;
}

export function showMessage(game, text, ms = 1600) {
  game.message = text;
  game.messageUntil = performance.now() + ms;
}

export function currentTurnUnit(game) {
  return game.turnOrder[game.turnIndex] || null;
}

// Advance to the next unit in the order; when the order is exhausted a new
// round starts and every unit gets its move/action back.
export function advanceTurn(game) {
  game.turnIndex++;
  if (game.turnIndex >= game.turnOrder.length) {
    game.turnIndex = 0;
    game.round++;
    for (const u of game.units) {
      if (!u.alive) continue;
      u.moved = false;
      u.acted = false;
      u.shielded = false;
    }
    rebuildTurnOrder(game);
    pushLog(game, `— Round ${game.round} —`);
  }
  const next = currentTurnUnit(game);
  if (next && next.side === 'enemy') game.phase = 'enemy';
  if (next && next.side === 'player') game.phase = 'player';
}

// End the whole player phase: enemy units act one by one, then play resumes.
export function endPlayerPhase(game) {
  game.selectedId = null;
  game.enemyQueue = game.turnOrder.filter((u) => u.alive && u.side === 'enemy');
  game.phase = 'enemy';
  game.aiBusy = true;
  pushLog(game, 'Raiders move…');
}
