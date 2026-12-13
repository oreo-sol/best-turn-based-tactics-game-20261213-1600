// Tidebreak at Tanjung Priok — combat rules: movement range, attack range,
// hit chance, cover, high ground, damage and abilities. One job: the numbers
// behind every fight, kept apart from drawing and input.

import { BOARD_COLS, BOARD_ROWS, TERRAIN, TERRAIN_MOVE_COST, COVER_BONUS, HIGH_GROUND_DAMAGE, BASE_HIT } from './config.js';
import { unitAt, pushLog } from './state.js';

export function inBounds(x, y) {
  return x >= 0 && x < BOARD_COLS && y >= 0 && y < BOARD_ROWS;
}

export function terrainAt(game, x, y) {
  return inBounds(x, y) ? game.grid[y][x] : TERRAIN.CRATE;
}

export function isBlocked(game, x, y, ignoreUnit) {
  if (!inBounds(x, y)) return true;
  if (terrainAt(game, x, y) === TERRAIN.CRATE) return true;
  const u = unitAt(game, x, y);
  return !!u && u !== ignoreUnit;
}

// Breadth-first reachable tiles for a unit, honouring move costs (water 2).
export function reachableTiles(game, unit) {
  const start = `${unit.x},${unit.y}`;
  const cost = new Map([[start, 0]]);
  const queue = [{ x: unit.x, y: unit.y, c: 0 }];
  const out = new Set();
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(game, nx, ny);
      if (t === TERRAIN.CRATE) continue;
      const step = TERRAIN_MOVE_COST[t];
      const nc = cur.c + step;
      if (nc > unit.move) continue;
      const key = `${nx},${ny}`;
      if (cost.has(key) && cost.get(key) <= nc) continue;
      if (unitAt(game, nx, ny) && !(nx === unit.x && ny === unit.y)) continue;
      cost.set(key, nc);
      queue.push({ x: nx, y: ny, c: nc });
      out.add(key);
    }
  }
  out.delete(start);
  return out;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Tiles a unit could attack from where it stands (range, Manhattan).
export function attackableTiles(game, unit) {
  const out = new Set();
  for (let y = 0; y < BOARD_ROWS; y++) {
    for (let x = 0; x < BOARD_COLS; x++) {
      if (manhattan({ x, y }, unit) <= unit.range && manhattan({ x, y }, unit) > 0) out.add(`${x},${y}`);
    }
  }
  return out;
}

export function nextToCrate(game, unit) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (terrainAt(game, unit.x + dx, unit.y + dy) === TERRAIN.CRATE) return true;
  }
  return false;
}

export function onHighGround(game, unit) {
  return terrainAt(game, unit.x, unit.y) === TERRAIN.HIGH;
}

// The damage preview: what a shot would do before it is taken.
export function previewAttack(game, attacker, target) {
  const dist = manhattan(attacker, target);
  if (dist > attacker.range || dist === 0) return null;
  let hit = BASE_HIT;
  const reasons = [];
  if (nextToCrate(game, target)) { hit -= COVER_BONUS; reasons.push('target behind crate cover'); }
  if (dist > Math.ceil(attacker.range / 2)) { hit -= 10; reasons.push('long shot'); }
  if (attacker.deadeye) { hit += 20; reasons.push('Deadeye aim'); }
  if (onHighGround(game, attacker)) reasons.push('firing from high ground');
  hit = Math.max(15, Math.min(98, hit));
  let dmg = attacker.dmg + (onHighGround(game, attacker) ? HIGH_GROUND_DAMAGE : 0);
  if (attacker.deadeye) dmg += 2;
  return { hit, dmg, reasons };
}

export function resolveAttack(game, attacker, target, opts = {}) {
  const preview = previewAttack(game, attacker, target);
  if (!preview) return null;
  game.shotsFired++;
  const roll = game.rng() * 100;
  const hit = roll < preview.hit;
  let result = { hit, roll: Math.round(roll), ...preview };
  if (hit) {
    game.shotsHit++;
    let dmg = preview.dmg;
    if (target.shielded) dmg = Math.max(1, dmg - 2);
    target.hp -= dmg;
    result.dmg = dmg;
    if (attacker.side === 'player') game.stats.damageDealt += dmg;
    else game.stats.damageTaken += dmg;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      if (attacker.side === 'player') game.kills++;
      pushLog(game, `${attacker.name} hit ${target.name} for ${dmg} — ${target.name} is down.`);
    } else {
      pushLog(game, `${attacker.name} hit ${target.name} for ${dmg} (${target.hp}/${target.maxHp} HP left).`);
    }
  } else {
    const why = preview.reasons.length ? ` — ${preview.reasons.join(', ')}` : '';
    pushLog(game, `${attacker.name} missed ${target.name} (${preview.hit}% hit)${why}.`);
  }
  attacker.deadeye = false;
  attacker.acted = true;
  return result;
}

export function healAlly(game, medic, target) {
  const amount = 6;
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  game.stats.heals += healed;
  medic.acted = true;
  pushLog(game, `${medic.name} dressed ${target.name}'s wounds (+${healed} HP).`);
  return healed;
}

export function blastCharge(game, sapper, target) {
  const victims = [target];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const u = unitAt(game, target.x + dx, target.y + dy);
    if (u && u.side === 'enemy') victims.push(u);
  }
  let down = 0;
  for (const v of victims) {
    v.hp -= 3;
    if (v.hp <= 0) { v.hp = 0; v.alive = false; down++; game.kills++; }
  }
  sapper.acted = true;
  pushLog(game, `${sapper.name} set off a blast charge — ${victims.length} raider${victims.length === 1 ? '' : 's'} caught, ${down} down.`);
  return { victims: victims.length, down };
}
