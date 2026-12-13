// Emberfall Wardens — unit classes, abilities and roster factories.
// Every class has its own silhouette glyph, colour and job; abilities carry
// cooldowns and set up the combo system described in config.js.
export const CLASSES = {
  blade: {
    name: 'Blade', icon: '⚔', color: '#ffd166', hp: 30, atk: 10, def: 3, move: 4,
    minRange: 1, maxRange: 1, hit: 92,
    ability: { id: 'whirl', name: 'Whirlwind', icon: '🌀', cd: 3, range: 1, aoe: true,
      text: 'Hit every adjacent foe for 7. Marked foes take +4.' },
    blurb: 'Front-line duellist. Cashes in marks, holds bridges.',
  },
  archer: {
    name: 'Archer', icon: '🏹', color: '#8be28b', hp: 22, atk: 9, def: 1, move: 4,
    minRange: 2, maxRange: 3, hit: 88,
    ability: { id: 'mark', name: 'Hunter Mark', icon: '🎯', cd: 2, range: 4,
      text: 'Mark a foe (range 4): next ally hit +4 dmg, cannot miss.' },
    blurb: 'Long bow. Marks targets for the team to execute.',
  },
  pyro: {
    name: 'Pyromancer', icon: '🔥', color: '#ff8a5c', hp: 21, atk: 11, def: 1, move: 3,
    minRange: 1, maxRange: 2, hit: 85,
    ability: { id: 'nova', name: 'Cinder Nova', icon: '💥', cd: 3, range: 3, aoe: true,
      text: 'Blast a 3x3 area for 8 and burn. Oil ignites for +6.' },
    blurb: 'Area fire. Ignites oil, burns clustered foes.',
  },
  warden: {
    name: 'Warden', icon: '🛡', color: '#7fd4ff', hp: 28, atk: 7, def: 4, move: 3,
    minRange: 1, maxRange: 1, hit: 90,
    ability: { id: 'aegis', name: 'Aegis + Mend', icon: '✚', cd: 2, range: 2, ally: true,
      text: 'Heal an ally 10 and shield them: melee attackers take 4 counter.' },
    blurb: 'Healer-guardian. Shields turn defence into damage.',
  },
  skirmisher: {
    name: 'Skirmisher', icon: '🗡', color: '#e2a6ff', hp: 24, atk: 8, def: 2, move: 6,
    minRange: 1, maxRange: 1, hit: 94,
    ability: { id: 'shove', name: 'Oil & Shove', icon: '🛢', cd: 2, range: 1,
      text: 'Coat a foe in oil and shove it 1 tile. Lava/rock = +5 and stun.' },
    blurb: 'Fastest feet. Oils targets, shoves foes into lava.',
  },
  husk: {
    name: 'Ash Husk', icon: '👹', color: '#c96f5a', hp: 20, atk: 8, def: 2, move: 4,
    minRange: 1, maxRange: 1, hit: 85, foe: true, blurb: 'Shambling ash brute.',
  },
  stinger: {
    name: 'Cinder Stinger', icon: '🦂', color: '#e0b34e', hp: 16, atk: 9, def: 1, move: 6,
    minRange: 1, maxRange: 1, hit: 90, foe: true, blurb: 'Fast flanker; hunts your back line.',
  },
  cultist: {
    name: 'Storm Cultist', icon: '🧙', color: '#9a7fe0', hp: 18, atk: 10, def: 1, move: 3,
    minRange: 2, maxRange: 3, hit: 84, foe: true, blurb: 'Ranged hexer. Keep cover between you.',
  },
  brute: {
    name: 'Basalt Brute', icon: '🦏', color: '#8d99ae', hp: 36, atk: 12, def: 5, move: 3,
    minRange: 1, maxRange: 1, hit: 82, foe: true, blurb: 'Armoured wall. Mark it, oil it, burn it.',
  },
  boss: {
    name: 'Cindermaw Matriarch', icon: '🐉', color: '#ff5a2a', hp: 64, atk: 13, def: 4, move: 3,
    minRange: 1, maxRange: 2, hit: 88, foe: true, boss: true,
    blurb: 'BOSS — at half health she enrages: +3 ATK, summons husks, lava spreads.',
  },
};

let nextId = 1;
export function makeUnit(cls, name, x, y, side) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, x, y, side,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    minRange: c.minRange, maxRange: c.maxRange, hit: c.hit,
    icon: c.icon, color: c.color, boss: !!c.boss,
    acted: false, moved: false, cd: 0, phase2: false,
    status: { burn: 0, oil: false, mark: false, shield: 0, stun: 0 },
    intent: null,
  };
}

export function statusBadges(u) {
  const out = [];
  if (u.status.burn > 0) out.push('🔥' + u.status.burn);
  if (u.status.oil) out.push('🛢OIL');
  if (u.status.mark) out.push('🎯MARK');
  if (u.status.shield > 0) out.push('🛡' + u.status.shield);
  if (u.status.stun > 0) out.push('💫STUN');
  return out;
}

export function statusText(u) {
  const parts = [];
  if (u.status.burn > 0) parts.push('Burning ' + u.status.burn + ' turns (-3 HP/turn)');
  if (u.status.oil) parts.push('Oiled — fire deals +6');
  if (u.status.mark) parts.push('Marked — next hit +4, cannot miss');
  if (u.status.shield > 0) parts.push('Shielded ' + u.status.shield + ' turns (counters melee)');
  if (u.status.stun > 0) parts.push('Stunned — skips a turn');
  return parts.join(' · ');
}
