// Tidebreak at Tanjung Priok — rendering: everything drawn on the canvas,
// from the harbour board to the turn-order bar. One job: paint the game.

import { BOARD_COLS, BOARD_ROWS, TILE, TERRAIN, MISSIONS, UPGRADES, GAME_TITLE, GAME_SUBTITLE } from './config.js';
import { reachableTiles, attackableTiles, previewAttack, manhattan, onHighGround, nextToCrate } from './combat.js';
import { selectedUnit, aliveSide, currentTurnUnit } from './state.js';

// Layout: board on the left, side panel on the right.
export const BOARD_X = 24;
export const BOARD_Y = 84;
export const PANEL_X = BOARD_X + BOARD_COLS * TILE + 24;
export const PANEL_W = 1280 - PANEL_X - 24;
// The End Turn button sits under the board, where the panel never reaches.
export const END_TURN_BUTTON = { x: BOARD_X, y: 690, w: 320, h: 44 };

const COLORS = {
  dock: '#2b3a4d', dockAlt: '#27374a', water: '#1d4e6b', waterAlt: '#1a4661',
  crate: '#6b4a2b', crateEdge: '#8a6238', high: '#4d5c33', highAlt: '#46542e',
  grid: 'rgba(255,255,255,0.10)', move: 'rgba(90,200,120,0.35)',
  range: 'rgba(220,90,90,0.22)', hover: 'rgba(255,255,255,0.25)',
  panel: '#131f2e', panelEdge: '#24344a', text: '#e8eef5', dim: '#93a5b8',
  gold: '#e8b13c', red: '#e05a5a', green: '#7ddb7d',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? '700' : '400'} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

export function drawTerrainTile(ctx, x, y, t, px, py) {
  if (t === TERRAIN.WATER) {
    ctx.fillStyle = (x + y) % 2 ? COLORS.water : COLORS.waterAlt;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(120,200,240,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + TILE / 2 - 6);
    ctx.quadraticCurveTo(px + TILE / 2, py + TILE / 2 + 4, px + TILE - 10, py + TILE / 2 - 6);
    ctx.moveTo(px + 10, py + TILE / 2 + 8);
    ctx.quadraticCurveTo(px + TILE / 2, py + TILE / 2 + 16, px + TILE - 10, py + TILE / 2 + 8);
    ctx.stroke();
  } else if (t === TERRAIN.CRATE) {
    ctx.fillStyle = '#241a10';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = COLORS.crate;
    ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
    ctx.strokeStyle = COLORS.crateEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 6, py + 6, TILE - 12, TILE - 12);
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 6); ctx.lineTo(px + TILE - 6, py + TILE - 6);
    ctx.moveTo(px + TILE - 6, py + 6); ctx.lineTo(px + 6, py + TILE - 6);
    ctx.stroke();
  } else if (t === TERRAIN.HIGH) {
    ctx.fillStyle = (x + y) % 2 ? COLORS.high : COLORS.highAlt;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(220,230,160,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 8, py + 8, TILE - 16, TILE - 16);
    ctx.fillStyle = 'rgba(220,230,160,0.8)';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 12);
    ctx.lineTo(px + TILE / 2 + 8, py + 26);
    ctx.lineTo(px + TILE / 2 - 8, py + 26);
    ctx.closePath();
    ctx.fill();
    text(ctx, '+1 DMG', px + TILE / 2, py + TILE - 12, 9, 'rgba(230,240,180,0.9)', 'center', true);
  } else {
    ctx.fillStyle = (x + y) % 2 ? COLORS.dock : COLORS.dockAlt;
    ctx.fillRect(px, py, TILE, TILE);
  }
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// Distinct silhouette per class: vanguard shield, sharpshooter long rifle,
// medic cross, sapper charge pack; raiders are spiked, brutes are wide.
function drawUnitShape(ctx, unit, px, py) {
  const cx = px + TILE / 2, cy = py + TILE / 2;
  const r = 20;
  ctx.fillStyle = unit.color;
  ctx.strokeStyle = unit.dark;
  ctx.lineWidth = 3;
  if (unit.cls === 'vanguard') {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = unit.dark;
    ctx.fillRect(cx - 12, cy - 4, 24, 8);
    ctx.fillRect(cx - 4, cy - 12, 8, 24);
  } else if (unit.cls === 'sharpshooter') {
    ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = unit.dark;
    ctx.fillRect(cx - 2, cy - 24, 4, 34);
    ctx.beginPath(); ctx.arc(cx, cy - 18, 5, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'medic') {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 4, cy - 12, 8, 24);
    ctx.fillRect(cx - 12, cy - 4, 24, 8);
  } else if (unit.cls === 'sapper') {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = unit.dark;
    ctx.beginPath(); ctx.arc(cx - 9, cy - 9, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 9, cy - 9, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 3, cy + 2, 6, 10);
  } else if (unit.cls === 'brute') {
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = unit.dark;
    ctx.beginPath(); ctx.arc(cx - 10, cy - 8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 10, cy - 8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 12, cy + 4, 24, 5);
  } else if (unit.cls === 'captain') {
    ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 6); ctx.lineTo(cx, cy - 22); ctx.lineTo(cx + 14, cy - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = unit.dark;
    ctx.fillRect(cx - 10, cy + 2, 20, 4);
  } else {
    // raider / gunner: spiked circle, gunner carries a barrel line
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = unit.dark;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8));
      ctx.lineTo(cx + Math.cos(a + 0.4) * r, cy + Math.sin(a + 0.4) * r);
      ctx.closePath(); ctx.fill();
    }
    if (unit.cls === 'gunner') {
      ctx.fillRect(cx - 2, cy - 26, 4, 30);
    }
  }
  // HP pips above the unit.
  const w = 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - w / 2, py + 3, w, 6);
  ctx.fillStyle = unit.side === 'player' ? COLORS.green : COLORS.red;
  ctx.fillRect(cx - w / 2, py + 3, (w * Math.max(0, unit.hp)) / unit.maxHp, 6);
  text(ctx, unit.short, cx, py + TILE - 8, 10, '#ffffff', 'center', true);
}

export function drawBoard(ctx, game) {
  for (let y = 0; y < BOARD_ROWS; y++) {
    for (let x = 0; x < BOARD_COLS; x++) {
      drawTerrainTile(ctx, x, y, game.grid[y][x], BOARD_X + x * TILE, BOARD_Y + y * TILE);
    }
  }
  const sel = selectedUnit(game);
  if (sel && game.phase === 'player') {
    if (!sel.moved) {
      // Move range: a bright green wash — the tiles this unit can reach.
      const reach = reachableTiles(game, sel);
      ctx.fillStyle = 'rgba(80,220,130,0.45)';
      for (const key of reach) {
        const [x, y] = key.split(',').map(Number);
        ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (!sel.acted) {
      // Attack range: a red frame and corner mark per tile, never a wash —
      // the range overlay must never hide the board beneath it.
      const atk = attackableTiles(game, sel);
      ctx.strokeStyle = 'rgba(255,90,90,0.85)';
      ctx.fillStyle = 'rgba(255,90,90,0.85)';
      ctx.lineWidth = 2;
      for (const key of atk) {
        const [x, y] = key.split(',').map(Number);
        const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
        ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
        ctx.beginPath();
        ctx.moveTo(px + 4, py + 4); ctx.lineTo(px + 14, py + 4); ctx.lineTo(px + 4, py + 14);
        ctx.closePath(); ctx.fill();
      }
    }
    // Selected unit ring.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(BOARD_X + sel.x * TILE + 2, BOARD_Y + sel.y * TILE + 2, TILE - 4, TILE - 4);
  }
  // Hovered tile.
  if (game.hovered) {
    const { x, y } = game.hovered;
    ctx.fillStyle = COLORS.hover;
    ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
  }
  // Units.
  for (const u of game.units) {
    if (!u.alive) continue;
    drawUnitShape(ctx, u, BOARD_X + u.x * TILE, BOARD_Y + u.y * TILE);
  }
  // Damage preview line from selected unit to hovered enemy.
  if (sel && game.hoverTargetId) {
    const target = game.units.find((u) => u.id === game.hoverTargetId);
    if (target) {
      const pv = previewAttack(game, sel, target);
      if (pv) {
        ctx.strokeStyle = pv.hit >= 70 ? '#ffd76a' : '#e05a5a';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(BOARD_X + sel.x * TILE + TILE / 2, BOARD_Y + sel.y * TILE + TILE / 2);
        ctx.lineTo(BOARD_X + target.x * TILE + TILE / 2, BOARD_Y + target.y * TILE + TILE / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
}

export function drawTopBar(ctx, game) {
  ctx.fillStyle = '#0e1826';
  ctx.fillRect(0, 0, 1280, 64);
  text(ctx, GAME_TITLE, 24, 22, 22, COLORS.text, 'left', true);
  text(ctx, game.mission ? game.mission.name : GAME_SUBTITLE, 24, 46, 13, COLORS.dim);
  if (game.mission) {
    const foes = aliveSide(game, 'enemy').length;
    const friends = aliveSide(game, 'player').length;
    text(ctx, `Round ${game.round}`, 980, 22, 16, COLORS.text, 'left', true);
    text(ctx, `Defenders ${friends}  •  Raiders left ${foes}`, 980, 46, 13, foes ? COLORS.red : COLORS.green, 'left', true);
  }
  text(ctx, 'M mute', 1230, 46, 11, COLORS.dim, 'right');
}

export function drawTurnOrder(ctx, game) {
  const x = PANEL_X, y = 84, w = PANEL_W;
  text(ctx, 'TURN ORDER', x, y + 8, 13, COLORS.dim, 'left', true);
  // The highlighted row is the unit whose turn it is: the selected defender,
  // else the first defender who can still act.
  const sel = selectedUnit(game);
  const nextToAct = sel || game.turnOrder.find((u) => u.side === 'player' && u.alive && (!u.moved || !u.acted));
  let cy = y + 26;
  for (let i = 0; i < game.turnOrder.length; i++) {
    const u = game.turnOrder[i];
    const active = nextToAct && u.id === nextToAct.id;
    ctx.fillStyle = active ? '#1d3049' : COLORS.panel;
    roundRect(ctx, x, cy, w, 26, 6);
    ctx.fill();
    if (active) { ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2; roundRect(ctx, x, cy, w, 26, 6); ctx.stroke(); }
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(x + 14, cy + 13, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${u.name}  ${u.hp}/${u.maxHp}`, x + 28, cy + 13, 12, u.alive ? COLORS.text : '#5a6a7a', 'left', active);
    if (u.moved && u.acted) text(ctx, 'done', x + w - 10, cy + 13, 11, COLORS.dim, 'right');
    else if (u.moved || u.acted) text(ctx, 'acted', x + w - 10, cy + 13, 11, COLORS.dim, 'right');
    cy += 30;
  }
  return cy;
}

export function drawSelectedPanel(ctx, game, y0) {
  const x = PANEL_X, w = PANEL_W;
  let y = y0 + 10;
  const sel = selectedUnit(game);
  const hoverTarget = game.units.find((u) => u.id === game.hoverTargetId);
  if (sel) {
    text(ctx, 'SELECTED', x, y + 8, 13, COLORS.dim, 'left', true);
    y += 26;
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, x, y, w, 86, 8); ctx.fill();
    text(ctx, `${sel.name} — ${sel.cls.toUpperCase()}`, x + 12, y + 18, 15, COLORS.text, 'left', true);
    text(ctx, `HP ${sel.hp}/${sel.maxHp}   Move ${sel.move}   Range ${sel.range}   Dmg ${sel.dmg}`, x + 12, y + 40, 12, COLORS.dim);
    text(ctx, sel.blurb, x + 12, y + 62, 11, COLORS.dim);
    y += 96;
    if (sel.ability) {
      text(ctx, `Ability — ${sel.ability.name}: ${sel.ability.desc}`, x, y + 8, 12, COLORS.gold);
      y += 24;
    }
    if (hoverTarget && hoverTarget.side === 'enemy') {
      const pv = previewAttack(game, sel, hoverTarget);
      if (pv) {
        ctx.fillStyle = '#2a1f10';
        roundRect(ctx, x, y, w, 52, 8); ctx.fill();
        ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 1.5;
        roundRect(ctx, x, y, w, 52, 8); ctx.stroke();
        text(ctx, `Damage preview: ${pv.dmg} damage at ${pv.hit}% hit`, x + 12, y + 16, 13, '#ffd76a', 'left', true);
        text(ctx, pv.reasons.length ? pv.reasons.join(' · ') : 'Clear shot.', x + 12, y + 36, 11, COLORS.dim);
        y += 62;
      }
    }
  } else if (hoverTarget) {
    text(ctx, `${hoverTarget.name} — HP ${hoverTarget.hp}/${hoverTarget.maxHp}  •  Dmg ${hoverTarget.dmg}  •  Range ${hoverTarget.range}`, x, y + 8, 12, COLORS.text);
    y += 24;
  } else {
    text(ctx, 'Click one of your defenders to select it.', x, y + 8, 12, COLORS.dim);
    y += 24;
  }
  return y;
}

export function drawLog(ctx, game, y0) {
  const x = PANEL_X, w = PANEL_W;
  let y = y0 + 6;
  text(ctx, 'BATTLE LOG', x, y + 8, 13, COLORS.dim, 'left', true);
  y += 26;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, 76, 8); ctx.fill();
  let ly = y + 14;
  for (const line of game.log.slice(0, 4)) {
    text(ctx, line, x + 10, ly, 11, COLORS.text);
    ly += 17;
  }
  return y + 76;
}

export function drawEndTurnButton(ctx, game) {
  const { x, y, w, h } = END_TURN_BUTTON;
  ctx.fillStyle = game.phase === 'player' ? '#2d5a2d' : '#333d4a';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = game.phase === 'player' ? COLORS.green : COLORS.dim;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  text(ctx, game.phase === 'player' ? 'END TURN  (Enter)' : 'RAIDERS’ TURN…', x + w / 2, y + 22, 15, '#ffffff', 'center', true);
  return END_TURN_BUTTON;
}

export function drawMessage(ctx, game) {
  if (!game.message || performance.now() > game.messageUntil) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  text(ctx, game.message, 640, 400, 34, '#ffffff', 'center', true);
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, 1280, 800);
  // Harbour skyline: crates, crane, water — kept clear of the centred text.
  ctx.fillStyle = '#13273d';
  ctx.fillRect(0, 520, 1280, 280);
  ctx.fillStyle = '#1d4e6b';
  ctx.fillRect(0, 640, 1280, 160);
  ctx.strokeStyle = '#e8b13c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(120, 520); ctx.lineTo(120, 380); ctx.lineTo(330, 380); ctx.lineTo(330, 440);
  ctx.moveTo(120, 380); ctx.lineTo(60, 430);
  ctx.stroke();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(1000, 440, 90, 80); ctx.fillRect(1100, 440, 90, 80); ctx.fillRect(1050, 360, 90, 80);
  ctx.fillStyle = '#e8b13c';
  ctx.beginPath(); ctx.arc(1160, 110, 38, 0, Math.PI * 2); ctx.fill();
  text(ctx, GAME_TITLE, 640, 180, 54, '#ffffff', 'center', true);
  text(ctx, GAME_SUBTITLE, 640, 230, 17, COLORS.dim, 'center');
  text(ctx, 'Defend Tanjung Priok harbour across 3 missions.', 640, 300, 16, COLORS.text, 'center');
  text(ctx, '4 defenders — Vanguard, Sharpshooter, Medic, Sapper — against the raiders of Kapten Gelap.', 640, 330, 16, COLORS.text, 'center');
  text(ctx, 'Click a defender, then a blue tile to move, a red tile to attack. Crates are cover. High ground hits harder.', 640, 360, 14, COLORS.dim, 'center');
  ctx.fillStyle = '#2d5a2d';
  roundRect(ctx, 490, 420, 300, 56, 10); ctx.fill();
  ctx.strokeStyle = COLORS.green; ctx.lineWidth = 2;
  roundRect(ctx, 490, 420, 300, 56, 10); ctx.stroke();
  text(ctx, 'START THE DEFENCE', 640, 449, 18, '#ffffff', 'center', true);
  game.titleButton = { x: 490, y: 420, w: 300, h: 56 };
  text(ctx, 'Mouse + keyboard  •  Enter ends turn  •  M mutes sound', 640, 520, 13, COLORS.dim, 'center');
}

export function drawBrief(ctx, game) {
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, 1280, 800);
  // Before the first mission starts there is no active mission yet: brief the
  // next one from the mission list.
  const m = game.mission || MISSIONS[game.missionIndex];
  text(ctx, m.name, 640, 220, 40, '#ffffff', 'center', true);
  const words = m.brief.split(' ');
  let line = '';
  let y = 290;
  const lines = [];
  for (const w of words) {
    if ((line + ' ' + w).length > 78) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w;
  }
  lines.push(line);
  for (const l of lines) { text(ctx, l, 640, y, 18, COLORS.text, 'center'); y += 28; }
  y += 30;
  text(ctx, `Your squad: Vanguard, Sharpshooter, Medic, Sapper  •  Raiders to defeat: ${m.enemies.length}`, 640, y, 15, COLORS.dim, 'center');
  ctx.fillStyle = '#2d5a2d';
  roundRect(ctx, 490, y + 50, 300, 56, 10); ctx.fill();
  text(ctx, 'DEPLOY', 640, y + 79, 18, '#ffffff', 'center', true);
  game.briefButton = { x: 490, y: y + 50, w: 300, h: 56 };
}

export function drawUpgrade(ctx, game) {
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, 1280, 800);
  text(ctx, 'MISSION CLEAR', 640, 180, 44, COLORS.green, 'center', true);
  text(ctx, `The pier holds. Choose one upgrade before the next mission.`, 640, 240, 18, COLORS.text, 'center');
  let y = 320;
  for (let i = 0; i < UPGRADES.length; i++) {
    const up = UPGRADES[i];
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, 340, y, 600, 64, 10); ctx.fill();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 1.5;
    roundRect(ctx, 340, y, 600, 64, 10); ctx.stroke();
    text(ctx, `${i + 1}. ${up.name}`, 370, y + 22, 18, COLORS.text, 'left', true);
    text(ctx, up.desc, 370, y + 46, 14, COLORS.dim);
    y += 80;
  }
  text(ctx, 'Click an upgrade, or press 1 / 2 / 3.', 640, y + 20, 14, COLORS.dim, 'center');
}

export function drawVictory(ctx, game) {
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = '#e8b13c';
  ctx.beginPath(); ctx.arc(640, 200, 60, 0, Math.PI * 2); ctx.fill();
  text(ctx, '★', 640, 200, 54, '#0c1420', 'center', true);
  text(ctx, 'TANJUNG PRIOK HOLDS', 640, 320, 44, '#ffffff', 'center', true);
  text(ctx, 'Kapten Gelap is defeated. The harbour opens at dawn — the cranes turn, the boats come home.', 640, 370, 17, COLORS.text, 'center');
  const acc = game.shotsFired ? Math.round((game.shotsHit / game.shotsFired) * 100) : 0;
  text(ctx, `Campaign: ${game.kills} raiders defeated  •  ${game.shotsFired} shots, ${acc}% hit  •  ${game.stats.damageDealt} damage dealt`, 640, 420, 15, COLORS.dim, 'center');
  text(ctx, 'Press R to play again.', 640, 480, 15, COLORS.dim, 'center');
}

export function drawDefeat(ctx, game) {
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, 1280, 800);
  text(ctx, 'THE HARBOUR FALLS', 640, 320, 44, COLORS.red, 'center', true);
  text(ctx, 'Every defender is down. The raiders take the pier — but the tide turns again.', 640, 370, 17, COLORS.text, 'center');
  text(ctx, 'Press R to try again.', 640, 430, 15, COLORS.dim, 'center');
}

export function drawBattle(ctx, game) {
  drawTopBar(ctx, game);
  drawBoard(ctx, game);
  let y = drawTurnOrder(ctx, game);
  y = drawSelectedPanel(ctx, game, y);
  y = drawLog(ctx, game, y);
  drawEndTurnButton(ctx, game);
  drawMessage(ctx, game);
}
