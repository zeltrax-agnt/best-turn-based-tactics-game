// Emberfall Wardens — shared constants: terrain table, combo recipes, tuning.
export const GAME_TITLE = 'Emberfall Wardens';
export const COLS = 12;
export const ROWS = 9;

export const TERRAIN = {
  '.': { name: 'Ash plain', icon: '', label: '', move: 1, def: 0, hit: 0, note: 'Open ash. No bonus either way.' },
  F: { name: 'Emberpine forest', icon: '🌲', label: 'COVER', move: 2, def: 2, hit: -15, note: 'Forest cover: defender +2 DEF, attackers -15% hit.' },
  H: { name: 'High crag', icon: '⛰', label: 'HIGH +HIT', move: 2, def: 1, hit: 0, note: 'High ground: attacker +15% hit, +1 damage. Defender +1 DEF.' },
  L: { name: 'Lava flow', icon: '🔥', label: 'LAVA 4', move: 2, def: 0, hit: 0, hazard: 4, note: 'Lava: ending a turn here burns for 4. Shove foes in!' },
  B: { name: 'Rope bridge', icon: '🪵', label: 'BRIDGE', move: 1, def: 0, hit: 0, note: 'Bridge chokepoint: no cover, hold the crossing.' },
  S: { name: 'Sky spring', icon: '💧', label: 'HEAL +5', move: 1, def: 0, hit: 0, heal: 5, note: 'Sky spring: heals 5 HP at the start of your turn.' },
  W: { name: 'Basalt rock', icon: '🪨', label: 'BLOCKED', move: 99, def: 0, hit: 0, blocked: true, note: 'Basalt rock blocks movement and shots.' },
  '*': { name: 'Storm beacon', icon: '🗼', label: 'BEACON', move: 99, def: 0, hit: 0, blocked: true, note: 'The storm beacon. Enemies hunt it — keep them off it.' },
};

// Combo recipes: a status applied by one class, cashed in by another.
export const COMBOS = [
  { id: 'oil-ignite', name: 'OIL → IGNITE', text: 'Skirmisher coats a foe in oil; any fire hit then deals +6 and burns.' },
  { id: 'mark', name: 'MARK → EXECUTE', text: 'Archer marks a foe; the next ally hit deals +4 and cannot miss.' },
  { id: 'shove', name: 'SHOVE → LAVA', text: 'Push a foe into lava or rock for bonus damage and a stun.' },
  { id: 'shield', name: 'SHIELD → COUNTER', text: 'A shielded Warden ally counters every melee hit for 4.' },
  { id: 'high', name: 'HIGH GROUND', text: 'Attack downhill from a crag: +15% hit and +1 damage.' },
];

export const TUNING = {
  critChance: 12,
  critBonus: 5,
  counterScale: 0.6,
  burnTick: 3,
  oilIgniteBonus: 6,
  markBonus: 4,
  shieldCounter: 4,
  bossPhaseAt: 0.5,
};

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
