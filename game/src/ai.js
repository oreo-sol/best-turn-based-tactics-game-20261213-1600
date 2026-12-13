// Tidebreak at Tanjung Priok — enemy AI: each raider picks the nearest defender,
// walks into range, and attacks. One job: decide what the enemy does, nothing else.

import { BOARD_COLS, BOARD_ROWS } from './config.js';
import { reachableTiles, attackableTiles, manhattan, resolveAttack, inBounds, terrainAt } from './combat.js';
import { unitAt, aliveSide, pushLog } from './state.js';
import { TERRAIN } from './config.js';

// Find the closest tile (reachable by this unit) from which a target is in range.
function bestApproachTile(game, unit, target) {
  const reach = reachableTiles(game, unit);
  let best = null;
  let bestScore = Infinity;
  const candidates = [...reach].map((k) => {
    const [x, y] = k.split(',').map(Number);
    return { x, y };
  });
  candidates.push({ x: unit.x, y: unit.y });
  for (const tile of candidates) {
    const d = manhattan(tile, target);
    if (d > unit.range) continue;
    // Prefer the closest approach, then the tile nearest the target.
    const score = d * 10 + manhattan(tile, { x: unit.x, y: unit.y });
    if (score < bestScore) { bestScore = score; best = tile; }
  }
  return best;
}

function nearestPlayer(game, unit) {
  const players = aliveSide(game, 'player');
  if (!players.length) return null;
  let best = players[0];
  let bestD = manhattan(unit, best);
  for (const p of players) {
    const d = manhattan(unit, p);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// One enemy unit takes its whole turn: move toward the nearest defender,
// then attack if anyone is in range. Returns a short description for the log.
export function takeEnemyTurn(game, unit) {
  if (!unit.alive) return;
  const target = nearestPlayer(game, unit);
  if (!target) return;
  const inRange = manhattan(unit, target) <= unit.range && manhattan(unit, target) > 0;
  if (!inRange) {
    const tile = bestApproachTile(game, unit, target);
    if (tile && (tile.x !== unit.x || tile.y !== unit.y)) {
      unit.x = tile.x;
      unit.y = tile.y;
      unit.moved = true;
    } else {
      // No tile in range: step toward the target along the best open tile.
      const reach = reachableTiles(game, unit);
      let best = null;
      let bestD = manhattan(unit, target);
      for (const key of reach) {
        const [x, y] = key.split(',').map(Number);
        const d = Math.abs(x - target.x) + Math.abs(y - target.y);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
      if (best) { unit.x = best.x; unit.y = best.y; unit.moved = true; }
    }
  }
  // Attack the weakest defender in range (raiders gang up on the hurt).
  const inReach = aliveSide(game, 'player').filter(
    (p) => manhattan(unit, p) <= unit.range && manhattan(unit, p) > 0,
  );
  if (inReach.length) {
    inReach.sort((a, b) => a.hp - b.hp);
    resolveAttack(game, unit, inReach[0]);
  } else {
    pushLog(game, `${unit.name} advances through the yard.`);
  }
  unit.acted = true;
}
