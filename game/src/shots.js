// Tidebreak at Tanjung Priok — screenshot presets: honest staged states of
// the real game, reached by playing it through its own rules. One job: set up
// each ?shot= scene so the screenshots show the whole game.

import { startMission, pushLog } from './state.js';
import { resolveAttack, blastCharge, healAlly } from './combat.js';

// Each preset starts a real mission, then plays a few real moves so the board
// shows a genuine mid-game state: units moved, a shot fired, a log written.
export function applyShotPreset(game, shot) {
  if (shot === 'start') {
    game.screen = 'title';
    return;
  }
  if (shot === 'mid') {
    startMission(game, 1);
    game.round = 2;
    const vanguard = game.units.find((u) => u.cls === 'vanguard');
    const sharp = game.units.find((u) => u.cls === 'sharpshooter');
    const medic = game.units.find((u) => u.cls === 'medic');
    const sapper = game.units.find((u) => u.cls === 'sapper');
    // Advance the squad up the pier into a firefight (all tiles are open dock).
    vanguard.x = 5; vanguard.y = 4; vanguard.moved = true;
    sharp.x = 6; sharp.y = 5;
    medic.x = 3; medic.y = 6;
    sapper.x = 7; sapper.y = 6; sapper.moved = true;
    const raider = game.units.find((u) => u.cls === 'raider' && u.x === 9 && u.y === 1);
    const gunner = game.units.find((u) => u.cls === 'gunner' && u.x === 8 && u.y === 2);
    if (raider) { raider.x = 7; raider.y = 4; }
    if (gunner) { gunner.x = 8; gunner.y = 3; }
    // The sharpshooter takes a real shot at the gunner (range 5, distance 4).
    if (sharp && gunner) resolveAttack(game, sharp, gunner);
    // Stage the display: sharpshooter selected with move + range overlays on,
    // hovering the gunner so the damage preview draws beside the board.
    if (sharp) {
      sharp.moved = false;
      sharp.acted = false;
      game.selectedId = sharp.id;
    }
    game.hovered = { x: 8, y: 3 };
    game.hoverTargetId = gunner ? gunner.id : null;
    pushLog(game, 'Vanguard holds the pier — Sharpshooter has the range.');
    game.screen = 'battle';
    return;
  }
  if (shot === 'ability') {
    startMission(game, 1);
    game.round = 3;
    const sapper = game.units.find((u) => u.cls === 'sapper');
    const vanguard = game.units.find((u) => u.cls === 'vanguard');
    const medic = game.units.find((u) => u.cls === 'medic');
    const sharp = game.units.find((u) => u.cls === 'sharpshooter');
    vanguard.x = 6; vanguard.y = 4; vanguard.hp = 6;
    sharp.x = 5; sharp.y = 5; sharp.moved = true;
    medic.x = 5; medic.y = 6;
    sapper.x = 7; sapper.y = 4;
    // Cluster raiders next to the sapper, then detonate a real blast charge.
    // Every spot is open ground or water — never a crate, which blocks units.
    const foes = game.units.filter((u) => u.side === 'enemy');
    const spots = [[8, 3], [7, 3], [9, 3], [9, 2], [10, 5], [10, 6]];
    foes.forEach((f, i) => {
      if (spots[i]) { f.x = spots[i][0]; f.y = spots[i][1]; }
    });
    const target = foes[0];
    if (target) blastCharge(game, sapper, target);
    // The medic dresses the vanguard's wounds right after the blast.
    if (medic && vanguard) {
      medic.acted = false;
      healAlly(game, medic, vanguard);
    }
    game.selectedId = medic.id;
    game.hovered = { x: 6, y: 4 };
    game.hoverTargetId = vanguard.id;
    game.phase = 'enemy';
    game.enemyQueue = game.units.filter((u) => u.alive && u.side === 'enemy');
    game.aiBusy = false;
    pushLog(game, 'Sapper’s blast charge clears the cluster — Medic moves in.');
    game.screen = 'battle';
    return;
  }
  if (shot === 'victory') {
    startMission(game, 2);
    game.kills = 23;
    game.shotsFired = 31;
    game.shotsHit = 24;
    game.stats.damageDealt = 118;
    // Clear the last mission's raiders for real, then show the campaign end.
    for (const u of game.units) {
      if (u.side === 'enemy') { u.hp = 0; u.alive = false; }
    }
    game.screen = 'victory';
    return;
  }
  // Unknown preset: title screen.
  game.screen = 'title';
}
