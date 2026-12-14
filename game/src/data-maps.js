// SLUICEBOUND data: hero classes, enemy kinds, abilities and the
// seven-chapter campaign. Terrain glyphs in map rows:
// . stone   ~ shallow water (wet, slow)   = deep channel (hazard)
// ^ steam vent   G sluice gate   # wall   * high stone   r reeds (cover)
// % cracked dam (floods when the tide clock strikes)

export const COLS = 9;
export const ROWS = 7;

export const HERO_CLASSES = {
  warden: {
    name: 'Warden', title: 'Brass Warden', hp: 14, move: 3, color: '#ffd166', dark: '#8a5a12',
    glyph: 'W', blurb: 'Shield wall. Shoves foes two tiles into the flood.',
    abilities: [
      { id: 'slam', name: 'Tide Slam', icon: '»', range: 1, dmg: 3, push: 2, desc: '3 dmg, PUSH 2. Into deep water: +3 drowning.' },
      { id: 'guard', name: 'Guard Link', icon: '⛨', range: 2, ally: true, desc: 'Ally gains 4 shield and a LINK to you.' },
    ],
  },
  keeper: {
    name: 'Sluicekeeper', title: 'Sluicekeeper', hp: 10, move: 3, color: '#4cc9f0', dark: '#14506b',
    glyph: 'S', blurb: 'Owns the gates. The river is her weapon.',
    abilities: [
      { id: 'jet', name: 'Gate Jet', icon: '≈', range: 3, dmg: 2, push: 3, desc: '2 dmg, PUSH 3 along the jet. Wet targets slide +1.' },
      { id: 'gate', name: 'Work the Gate', icon: '⚙', range: 99, gate: true, desc: 'Open/close any sluice gate: floods or drains its row.' },
    ],
  },
  storm: {
    name: 'Stormcaller', title: 'Stormcaller', hp: 9, move: 3, color: '#c77dff', dark: '#4a1d73',
    glyph: 'ϟ', blurb: 'Lightning loves wet enemies. Make them wet first.',
    abilities: [
      { id: 'bolt', name: 'Chain Lightning', icon: 'ϟ', range: 3, dmg: 3, chain: true, desc: '3 dmg, chains to every wet foe touching the target.' },
      { id: 'gust', name: 'Riptide Pull', icon: '«', range: 3, dmg: 1, pull: 2, desc: '1 dmg, PULL 2 toward you. Drag them off high stone.' },
    ],
  },
  blade: {
    name: 'Tideblade', title: 'Tideblade', hp: 11, move: 4, color: '#06d6a0', dark: '#045c44',
    glyph: 'T', blurb: 'Swaps places with anyone. Nobody holds a tile near her.',
    abilities: [
      { id: 'cut', name: 'Undertow Cut', icon: '✕', range: 1, dmg: 4, desc: '4 dmg. +2 if the target is wet. Kills refund your move.' },
      { id: 'swap', name: 'Swap Current', icon: '⇄', range: 3, swap: true, desc: 'Swap tiles with any unit in range 3. Drop foes in vents.' },
    ],
  },
  lantern: {
    name: 'Lantern Medic', title: 'Lantern Medic', hp: 10, move: 3, color: '#ffb703', dark: '#7a5200',
    glyph: 'L', blurb: 'Her light cancels enemy intents and mends the crew.',
    abilities: [
      { id: 'mend', name: 'Lantern Mend', icon: '✚', range: 3, ally: true, heal: 5, desc: 'Heal an ally 5 and give them a LINK.' },
      { id: 'flare', name: 'Blinding Flare', icon: '☀', range: 3, dmg: 1, blind: true, desc: '1 dmg and BLIND: the enemy intent is cancelled.' },
    ],
  },
  wright: {
    name: 'Gearwright', title: 'Gearwright', hp: 11, move: 3, color: '#f4845f', dark: '#7c3316',
    glyph: 'G', blurb: 'Steam, mines and a very loud wrench.',
    abilities: [
      { id: 'wrench', name: 'Wrench Arc', icon: '⚒', range: 2, dmg: 3, push: 1, desc: '3 dmg, PUSH 1. On a vent tile: steam bursts for +3.' },
      { id: 'mine', name: 'Pressure Mine', icon: '✸', range: 2, mine: true, desc: 'Plant a mine: first foe to step near takes 4 and flies back.' },
    ],
  },
};

export const ENEMY_KINDS = {
  knight: { name: 'Drowned Knight', hp: 9, move: 2, dmg: 3, range: 1, color: '#ef476f', glyph: 'K', intent: 'strike', blurb: 'Telegraphed sword arc.' },
  archer: { name: 'Brine Archer', hp: 6, move: 2, dmg: 2, range: 3, color: '#e07a5f', glyph: 'A', intent: 'shoot', blurb: 'Shoots the marked tile. Move off it!' },
  hound: { name: 'Silt Hound', hp: 5, move: 4, dmg: 2, range: 1, color: '#bc6c25', glyph: 'H', intent: 'lunge', blurb: 'Fast. Lunges in a straight line.' },
  cultist: { name: 'Rust Cultist', hp: 7, move: 2, dmg: 2, range: 2, color: '#9d4edd', glyph: 'C', intent: 'hex', blurb: 'Hexes heroes wet, then the eels come.' },
  wraith: { name: 'Flood Wraith', hp: 6, move: 3, dmg: 3, range: 1, color: '#90e0ef', glyph: 'F', intent: 'blink', blurb: 'Blinks behind the weakest hero.' },
  brute: { name: 'Barnacle Brute', hp: 16, move: 1, dmg: 4, range: 1, color: '#606c38', glyph: 'B', intent: 'slam', pushResist: 1, blurb: 'Push-resistant. Steam still cooks it.' },
  eel: { name: 'Storm Eel', hp: 6, move: 3, dmg: 2, range: 2, color: '#ffd60a', glyph: 'E', intent: 'zap', blurb: 'Zaps wet heroes and chains.' },
  boss: { name: 'THE GATE REVENANT', hp: 30, move: 2, dmg: 4, range: 2, color: '#ff1744', glyph: '♛', intent: 'flood', boss: true, blurb: 'Opens gates, summons drowned, floods the dam.' },
};

export const CHAPTERS = [
  {
    name: '1 · The Lower Sluice', goal: 'Rout the drowned. Push them into the deep channel!',
    tideEvery: 3, heroes: ['warden', 'keeper', 'storm', 'blade'],
    map: ['.........', '.r..~~...', '..#..=..r', '...GG====', '.r..=....', '..~~..#..', '.........'],
    foes: [['knight', 7, 1], ['hound', 8, 3], ['archer', 7, 5], ['knight', 6, 6]],
    spawns: [[1, 1], [1, 3], [0, 5], [2, 5]],
  },
  {
    name: '2 · Steamworks Yard', goal: 'Vents burst every other round — park foes on them.',
    tideEvery: 3, heroes: ['warden', 'wright', 'storm', 'lantern'],
    map: ['..^...^..', '.##...##.', '....r....', '.^..GG.^.', '....r....', '.##...##.', '..^...^..'],
    foes: [['brute', 7, 3], ['knight', 6, 1], ['knight', 6, 5], ['archer', 8, 0], ['hound', 8, 6]],
    spawns: [[1, 3], [1, 1], [0, 5], [2, 5]],
  },
  {
    name: '3 · Reeds of the Ninth Bell', goal: 'Wraiths blink behind your weakest. Guard the lantern.',
    tideEvery: 2, heroes: ['blade', 'lantern', 'keeper', 'storm'],
    map: ['.r.r.r.r.', '..~~.~~..', '.r..*..r.', '~~..GG.~~', '.r..=..r.', '..~~=~~..', '.r.r.r.r.'],
    foes: [['wraith', 7, 1], ['wraith', 7, 5], ['cultist', 8, 3], ['eel', 6, 3], ['knight', 7, 3]],
    spawns: [[1, 1], [1, 5], [0, 3], [2, 3]],
  },
  {
    name: '4 · The Cracked Dam', goal: 'The tide floods cracked tiles. Be uphill when it strikes.',
    tideEvery: 2, heroes: ['warden', 'keeper', 'wright', 'blade', 'storm'],
    map: ['*...%%...', '....%%.#.', '.r..%%...', '..GG%%.r.', '....%%...', '.#..%%.r.', '*...%%...'],
    foes: [['brute', 7, 3], ['archer', 8, 1], ['archer', 8, 5], ['hound', 6, 0], ['hound', 6, 6], ['cultist', 8, 3]],
    spawns: [[1, 1], [1, 3], [0, 5], [2, 5], [0, 1]],
  },
  {
    name: '5 · Eelwater Crossing', goal: 'Everything is wet here. Chain lightning is a feast.',
    tideEvery: 2, heroes: ['storm', 'keeper', 'blade', 'lantern', 'warden'],
    map: ['~~~~~~~~~', '~..r.r..~', '~~.###.~~', '~..GGG..~', '~~.###.~~', '~..r.r..~', '~~~~~~~~~'],
    foes: [['eel', 7, 1], ['eel', 7, 5], ['eel', 8, 3], ['knight', 6, 2], ['knight', 6, 4], ['cultist', 8, 0]],
    spawns: [[1, 1], [1, 3], [2, 5], [0, 5], [1, 5]],
  },
  {
    name: '6 · The Drowned Foundry', goal: 'Brutes shrug off pushes. Cook them, mine them, swap them.',
    tideEvery: 2, heroes: ['wright', 'warden', 'storm', 'blade', 'lantern'],
    map: ['.^..#..^.', '....=....', '.##.=..#.', '..^.G.^..', '.#..=..#.', '....=....', '.^..#..^.'],
    foes: [['brute', 7, 1], ['brute', 7, 5], ['wraith', 8, 3], ['archer', 8, 0], ['archer', 8, 6], ['hound', 6, 3]],
    spawns: [[1, 1], [1, 3], [0, 5], [2, 5], [0, 3]],
  },
  {
    name: '7 · THE GATE REVENANT', goal: 'BOSS: it works the gates itself. End it before the dam goes.',
    tideEvery: 2, heroes: ['warden', 'keeper', 'storm', 'blade', 'lantern', 'wright'],
    map: ['*..~~~..*', '.r..=..r.', '..^.=.^..', '.r.GGG.r.', '..^.=.^..', '.r..=..r.', '*..~~~..*'],
    foes: [['boss', 7, 3], ['knight', 6, 1], ['knight', 6, 5], ['eel', 8, 1], ['eel', 8, 5], ['cultist', 8, 3]],
    spawns: [[1, 1], [1, 3], [0, 5], [2, 5], [0, 1], [0, 3]],
  },
];

export const TUTORIAL = [
  ['READ THE INTENT', 'Red badges show exactly what each enemy will do. Move off marked tiles, blind them, or shove them out of line.'],
  ['SHOVE, DON’T JUST HIT', 'Pushes into deep water (+3), steam vents (+3) and mines beat raw damage. Swap and pull set the trap.'],
  ['WORK THE GATES', 'The Sluicekeeper opens gates to flood a row: foes go wet, slide further, and chain lightning jumps between them.'],
  ['LINK + COMBO', 'Heroes standing near allies LINK: attacks gain follow-ups. Fill the combo meter for a free SURGE action.'],
  ['MIND THE TIDE', 'Every few rounds the tide floods cracked and low tiles. The banner counts it down. Be uphill.'],
];
