// Tidebreak at Tanjung Priok — game configuration: board, terrain, unit classes,
// missions and the named dramatic scenario. One job: the numbers and layouts
// every other module reads, nothing else.

export const BOARD_COLS = 12;
export const BOARD_ROWS = 9;
export const TILE = 64;

// Terrain codes used in mission maps.
export const TERRAIN = {
  DOCK: 0, // plain concrete: normal move, no bonus
  WATER: 1, // harbour water: costs 2 move, no cover
  CRATE: 2, // stacked crate: blocks movement, gives cover to adjacent units
  HIGH: 3, // raised platform: +1 damage when attacking from it
};

export const TERRAIN_MOVE_COST = {
  [TERRAIN.DOCK]: 1,
  [TERRAIN.WATER]: 2,
  [TERRAIN.CRATE]: Infinity,
  [TERRAIN.HIGH]: 1,
};

export const COVER_BONUS = 25; // hit% lost when the target stands next to a crate
export const HIGH_GROUND_DAMAGE = 1; // bonus damage attacking from a platform
export const BASE_HIT = 78;

// Player unit classes. Each has a silhouette colour, a role, and one ability.
export const PLAYER_CLASSES = {
  vanguard: {
    name: 'Vanguard', short: 'VAN', color: '#e8b13c', dark: '#8a6a1d',
    hp: 14, move: 4, range: 1, dmg: 4, initiative: 6,
    ability: { id: 'shieldwall', name: 'Shield Wall', desc: '+2 defence until next turn' },
    blurb: 'Dock warden with a riot shield. Holds the line.',
  },
  sharpshooter: {
    name: 'Sharpshooter', short: 'SHR', color: '#4fc3e8', dark: '#1d6a8a',
    hp: 9, move: 4, range: 5, dmg: 4, initiative: 8,
    ability: { id: 'deadeye', name: 'Deadeye', desc: 'Next shot +20 hit, +2 damage' },
    blurb: 'Crane-spotter with a long rifle. Picks raiders off the pier.',
  },
  medic: {
    name: 'Medic', short: 'MED', color: '#7ddb7d', dark: '#2d7a2d',
    hp: 10, move: 4, range: 3, dmg: 2, initiative: 7,
    ability: { id: 'dressing', name: 'Field Dressing', desc: 'Heal an ally for 6 HP' },
    blurb: 'Harbour clinic nurse. Keeps the squad standing.',
  },
  sapper: {
    name: 'Sapper', short: 'SAP', color: '#e87d4f', dark: '#8a3d1d',
    hp: 11, move: 3, range: 2, dmg: 3, initiative: 5,
    ability: { id: 'blast', name: 'Blast Charge', desc: '3 damage to a target and its neighbours' },
    blurb: 'Demolitions hand. Clears clustered raiders in one bang.',
  },
};

// Enemy kinds.
export const ENEMY_KINDS = {
  raider: {
    name: 'Raider', short: 'RDR', color: '#c94f4f', dark: '#7a1d1d',
    hp: 7, move: 4, range: 1, dmg: 3, initiative: 5,
  },
  gunner: {
    name: 'Gunner', short: 'GUN', color: '#b06fd6', dark: '#5d2d7a',
    hp: 6, move: 3, range: 4, dmg: 3, initiative: 6,
  },
  brute: {
    name: 'Brute', short: 'BRU', color: '#d67d2e', dark: '#7a4413',
    hp: 13, move: 3, range: 1, dmg: 5, initiative: 3,
  },
  captain: {
    name: 'Kapten Gelap', short: 'KPT', color: '#8a2d6b', dark: '#4d1038',
    hp: 20, move: 4, range: 3, dmg: 5, initiative: 7,
  },
};

// Three missions: one harbour, escalating waves, each map ends when its
// raiders are defeated. Legend: . dock, ~ water, # crate, ^ high ground.
export const MISSIONS = [
  {
    id: 1, name: 'Mission 1 — The First Pier',
    brief: 'Raiders land at Pier 4 under cover of fog. Hold the pier: defeat every raider before they reach the warehouse gate.',
    map: [
      '............',
      '.##....~~...',
      '....#..~~...',
      '.....#......',
      '..^.........',
      '......#..^..',
      '............',
      '...~~....##.',
      '............',
    ],
    players: [
      { cls: 'vanguard', x: 2, y: 7 },
      { cls: 'sharpshooter', x: 4, y: 7 },
      { cls: 'medic', x: 3, y: 8 },
      { cls: 'sapper', x: 5, y: 8 },
    ],
    enemies: [
      { kind: 'raider', x: 9, y: 1 },
      { kind: 'raider', x: 10, y: 2 },
      { kind: 'gunner', x: 8, y: 0 },
      { kind: 'raider', x: 9, y: 4 },
      { kind: 'gunner', x: 11, y: 3 },
      { kind: 'brute', x: 10, y: 6 },
    ],
  },
  {
    id: 2, name: 'Mission 2 — The Container Maze',
    brief: 'The raiders push through the container yard. Crates are cover — use them, and watch the high platforms: a shot from above hurts more.',
    map: [
      '............',
      '.#..#...~~..',
      '.#..#..~~...',
      '....#.......',
      '..^....##...',
      '......##..^.',
      '....#.......',
      '.~~..#...#..',
      '............',
    ],
    players: [
      { cls: 'vanguard', x: 1, y: 7 },
      { cls: 'sharpshooter', x: 3, y: 8 },
      { cls: 'medic', x: 2, y: 8 },
      { cls: 'sapper', x: 4, y: 7 },
    ],
    enemies: [
      { kind: 'raider', x: 9, y: 1 },
      { kind: 'raider', x: 10, y: 0 },
      { kind: 'gunner', x: 8, y: 2 },
      { kind: 'gunner', x: 11, y: 4 },
      { kind: 'brute', x: 9, y: 5 },
      { kind: 'raider', x: 10, y: 7 },
      { kind: 'gunner', x: 7, y: 6 },
      { kind: 'brute', x: 11, y: 2 },
    ],
  },
  {
    id: 3, name: 'Mission 3 — The Last Crane',
    brief: 'Kapten Gelap himself comes for the harbour master’s crane. Defeat the captain and his crew, and Tanjung Priok stays open.',
    map: [
      '............',
      '.#....~~..#.',
      '.....~~.....',
      '..^....#....',
      '......#...^.',
      '....#.......',
      '.~~.....#...',
      '.....#......',
      '............',
    ],
    players: [
      { cls: 'vanguard', x: 2, y: 7 },
      { cls: 'sharpshooter', x: 4, y: 8 },
      { cls: 'medic', x: 3, y: 8 },
      { cls: 'sapper', x: 5, y: 7 },
    ],
    enemies: [
      { kind: 'captain', x: 9, y: 2 },
      { kind: 'raider', x: 8, y: 1 },
      { kind: 'raider', x: 10, y: 1 },
      { kind: 'gunner', x: 7, y: 3 },
      { kind: 'gunner', x: 11, y: 4 },
      { kind: 'brute', x: 9, y: 5 },
      { kind: 'brute', x: 10, y: 6 },
      { kind: 'raider', x: 8, y: 6 },
      { kind: 'gunner', x: 11, y: 0 },
    ],
  },
];

// Between-mission upgrades, picked after each victory.
export const UPGRADES = [
  { id: 'sharpen', name: 'Sharpened Rounds', desc: 'Every defender deals +1 damage.' },
  { id: 'boots', name: 'Harbour Boots', desc: 'Every defender moves +1 tile.' },
  { id: 'vests', name: 'Dock Vests', desc: 'Every defender gains +4 max HP and heals 4.' },
];

export const GAME_TITLE = 'TIDEBREAK AT TANJUNG PRIOK';
export const GAME_SUBTITLE = 'A turn-based tactics defence of Jakarta’s harbour — 3 missions, 4 defenders, 1 captain to stop.';
