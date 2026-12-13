// Emberfall Wardens — the three campaign maps (12x9 each).
// Legend: . plain  F forest cover  H high crag  L lava  B bridge
//         S sky spring (heal)  W basalt rock  * storm beacon
export const MISSIONS = [
  {
    id: 1, title: 'Ashfall Crossing', diff: '★☆☆  Warm-up rout',
    objective: 'ROUT — defeat every foe', kind: 'rout', par: 7,
    blurb: 'Ash husks hold the rope bridge over a lava cut. Take the crags, '
      + 'mark the brute, and shove something into the lava to learn the combos.',
    rows: [
      '..FF....HH..',
      '.F....LL..H.',
      '....W.LL....',
      '..S...BB..F.',
      '......BB....',
      '.H....LL..W.',
      '..F...LL....',
      '....F....FF.',
      '..HH....S...',
    ],
    players: [
      ['blade', 'Kael', 1, 4], ['archer', 'Sora', 0, 3], ['pyro', 'Ignis', 0, 5],
      ['warden', 'Mira', 1, 6], ['skirmisher', 'Vex', 2, 4],
    ],
    foes: [
      ['husk', 'Husk', 8, 3], ['husk', 'Husk', 9, 5], ['stinger', 'Stinger', 10, 4],
      ['cultist', 'Cultist', 10, 2], ['brute', 'Brute', 8, 4], ['husk', 'Husk', 11, 6],
    ],
  },
  {
    id: 2, title: 'Hold the Storm Beacon', diff: '★★☆  Defence',
    objective: 'DEFEND — beacon survives 6 turns', kind: 'defend', turns: 6, par: 6,
    blurb: 'The beacon calls the sky-ships home. Stingers sprint for it while '
      + 'cultists hex from the treeline. Shield the choke, burn the clusters.',
    rows: [
      '.FF...LL..F.',
      '....H.LL....',
      '..W...BB..H.',
      '.F....BB....',
      '...S..*...F.',
      '......BB....',
      '..H...BB..W.',
      '....F.LL....',
      '.FF...LL..S.',
    ],
    players: [
      ['blade', 'Kael', 4, 4], ['archer', 'Sora', 3, 3], ['pyro', 'Ignis', 3, 5],
      ['warden', 'Mira', 5, 5], ['skirmisher', 'Vex', 4, 6],
    ],
    foes: [
      ['stinger', 'Stinger', 11, 3], ['stinger', 'Stinger', 11, 5], ['husk', 'Husk', 9, 4],
      ['cultist', 'Cultist', 10, 1], ['cultist', 'Cultist', 10, 7], ['brute', 'Brute', 10, 4],
      ['husk', 'Husk', 11, 4],
    ],
  },
  {
    id: 3, title: 'The Cindermaw Matriarch', diff: '★★★  Boss fight',
    objective: 'BOSS — slay the Cindermaw Matriarch', kind: 'boss', par: 9,
    blurb: 'She nests between lava pools and enrages at half health, calling '
      + 'husks from the ash. Oil her, mark her, and never end a turn in lava.',
    rows: [
      '..H..LLL..F.',
      '.F...L.L..H.',
      '....W...W...',
      '..S..F.F..S.',
      '.H.........H',
      '....F...F...',
      '..W..LLL..W.',
      '.F...L.L..F.',
      '..H.......H.',
    ],
    players: [
      ['blade', 'Kael', 1, 4], ['archer', 'Sora', 0, 3], ['pyro', 'Ignis', 0, 5],
      ['warden', 'Mira', 1, 6], ['skirmisher', 'Vex', 2, 4],
    ],
    foes: [
      ['boss', 'Cindermaw', 9, 4], ['cultist', 'Cultist', 10, 2], ['cultist', 'Cultist', 10, 6],
      ['stinger', 'Stinger', 8, 3], ['stinger', 'Stinger', 8, 5], ['brute', 'Brute', 7, 4],
    ],
  },
];

export function terrainAt(mission, x, y) {
  return mission.rows[y][x];
}

export function beaconTile(mission) {
  for (let y = 0; y < mission.rows.length; y++) {
    const x = mission.rows[y].indexOf('*');
    if (x >= 0) return { x, y };
  }
  return null;
}
