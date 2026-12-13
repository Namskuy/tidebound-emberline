// Tidebound Emberline — balance tables: hero classes, enemy classes, terrain,
// status effects, party upgrades and the combat math every forecast quotes.
export const BOARD_W = 10;
export const BOARD_H = 8;
export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 136;

export const TERRAIN = {
  '.': { name: 'Meadow', move: 1, cover: 0, height: 0 },
  'T': { name: 'Emberwood', move: 2, cover: 2, height: 0 },
  '^': { name: 'High ground', move: 2, cover: 0, height: 1 },
  '~': { name: 'River', move: 99, cover: 0, height: 0 },
  '=': { name: 'Bridge', move: 1, cover: 0, height: 0 },
  '#': { name: 'Ruined wall', move: 99, cover: 0, height: 0 },
  'R': { name: 'Ruin stones', move: 2, cover: 1, height: 0 },
};

export const HEROES = [
  { id: 'kessa', name: 'Kessa', title: 'Bladewarden', hp: 26, move: 4, range: 1, dmg: 9, speed: 6, color: '#ff7a3c', cloak: '#b83a1e', hair: '#3a1c10', weapon: 'sword',
    ability: { name: 'Whirlwind', cd: 3, desc: 'Hit every adjacent enemy for 7. No counter.' } },
  { id: 'ivo', name: 'Ivo', title: 'Longshot', hp: 18, move: 4, range: 4, dmg: 8, speed: 7, color: '#39c2d7', cloak: '#14606e', hair: '#e8dcc0', weapon: 'bow',
    ability: { name: 'Piercing Shot', cd: 3, desc: 'Shoot through a whole row or column for 9.' } },
  { id: 'sari', name: 'Sari', title: 'Embermystic', hp: 17, move: 3, range: 3, dmg: 9, speed: 4, color: '#c86bff', cloak: '#5b2a86', hair: '#1c1030', weapon: 'staff',
    ability: { name: 'Ember Nova', cd: 4, desc: '3x3 blast: 7 damage and Burn every enemy inside.' } },
  { id: 'doru', name: 'Doru', title: 'Bulwark', hp: 34, move: 3, range: 1, dmg: 7, speed: 3, color: '#ffd23c', cloak: '#8a6a14', hair: '#20242c', weapon: 'shield',
    ability: { name: 'Stonewall', cd: 4, desc: 'Shield every ally for 8; enemies must attack Doru.' } },
  { id: 'lena', name: 'Lena', title: 'Skirmisher', hp: 20, move: 6, range: 1, dmg: 8, speed: 9, color: '#5ee06e', cloak: '#1e6e34', hair: '#7a2a4a', weapon: 'daggers',
    ability: { name: 'Shadowstep', cd: 3, desc: 'Teleport behind a foe within 4 and strike for 10.' } },
];

export const ENEMIES = {
  raider:  { name: 'Ash Raider', hp: 16, move: 4, range: 1, dmg: 7, speed: 5, color: '#e0483c', cloak: '#4a1618', weapon: 'axe', xp: 30 },
  archer:  { name: 'Ember-Eye', hp: 13, move: 4, range: 4, dmg: 6, speed: 6, color: '#ff9a3c', cloak: '#4a2c10', weapon: 'bow', xp: 35 },
  brute:   { name: 'Cinder Brute', hp: 30, move: 3, range: 1, dmg: 10, speed: 2, color: '#b03a5e', cloak: '#38101f', weapon: 'maul', xp: 55 },
  cultist: { name: 'Tide Cultist', hp: 14, move: 3, range: 3, dmg: 7, speed: 4, color: '#8a5cff', cloak: '#241448', weapon: 'staff', xp: 45 },
  boss:    { name: 'The Emberlord', hp: 48, move: 3, range: 2, dmg: 10, speed: 5, color: '#ff3c2e', cloak: '#2c0a0a', weapon: 'greatsword', xp: 200 },
};

export const STATUS = {
  burn:   { name: 'Burn', icon: 'B', color: '#ff7a3c', desc: '2 damage at turn start' },
  shield: { name: 'Shield', icon: 'S', color: '#39c2d7', desc: 'absorbs damage first' },
  stun:   { name: 'Stunned', icon: 'Z', color: '#ffd23c', desc: 'loses this turn' },
  slow:   { name: 'Slowed', icon: 'v', color: '#8ab6ff', desc: '-2 move' },
  taunt:  { name: 'Taunting', icon: '!', color: '#ffd23c', desc: 'enemies must attack this unit' },
  regen:  { name: 'Regen', icon: '+', color: '#5ee06e', desc: '+3 HP at turn start' },
};

export const UPGRADES = [
  { id: 'hearts', name: 'Ember Hearts', icon: 'HP', desc: 'Every hero gains +7 max HP and heals 7 now.' },
  { id: 'boots', name: 'Swift Boots', icon: 'MV', desc: 'Every hero gains +1 move, forever.' },
  { id: 'tidewalker', name: 'Tidewalkers', icon: 'TD', desc: 'The Tide no longer burns heroes; scorched-ground attacks deal +4.' },
  { id: 'sharpened', name: 'Sharpened Edge', icon: 'DM', desc: 'Every hero deals +2 damage with attacks and abilities.' },
  { id: 'phoenix', name: 'Phoenix Charm', icon: 'PH', desc: 'The first hero to fall each mission rises again at half HP.' },
  { id: 'medic', name: 'Field Medic', icon: 'MD', desc: 'Heal 40% between missions; heroes regenerate 2 HP each round.' },
];

export const TIDE = { burn: 2, bonus: 2, warnAhead: 1 };

export function chebyshev(a, b) { return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function tileKey(x, y) { return x + ',' + y; }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Deterministic per-tile hash so terrain texture never flickers between frames.
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
