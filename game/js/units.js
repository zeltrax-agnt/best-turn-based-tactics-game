// units.js — spawning wardens and husks, turn order, status helpers
import { CLASSES } from './config.js';

let nextId = 1;
export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y, px: x, py: y, // px/py = animated position
    hp: c.hp, maxHp: c.hp, move: c.move, moveLeft: c.move,
    rMin: c.rMin, rMax: c.rMax, atk: c.atk, def: c.def, spd: c.spd, hit: c.hit,
    ability: c.ability, abilityName: c.abilityName, cd: 0, cdMax: c.cdMax,
    color: c.color, glyph: c.glyph, shape: c.shape, label: c.label, blurb: c.blurb,
    status: { mark: 0, wet: 0, shield: 0 },
    moved: false, acted: false, flash: 0, intent: null, bonusAtk: 0,
  };
}

export function spawnMap(mapDef) {
  nextId = 1;
  const heroes = mapDef.heroes.map(([cls, name, x, y]) => makeUnit(cls, name, 'hero', x, y));
  const foes = mapDef.enemies.map(([cls, name, x, y]) => makeUnit(cls, name, 'enemy', x, y));
  // number duplicate husk names so intents can name their target clearly
  const seen = {};
  for (const u of foes) { seen[u.name] = (seen[u.name] || 0) + 1; }
  const count = {};
  for (const u of foes) if (seen[u.name] > 1) { count[u.name] = (count[u.name] || 0) + 1; u.name += ' ' + count[u.name]; }
  return [...heroes, ...foes];
}

export const alive = u => u.hp > 0;
export const heroesOf = units => units.filter(u => u.side === 'hero' && alive(u));
export const enemiesOf = units => units.filter(u => u.side === 'enemy' && alive(u));
export const unitAt = (units, x, y) => units.find(u => alive(u) && u.x === x && u.y === y) || null;

// initiative: speed first, wardens win ties so the player opens most rounds
export function turnOrder(units) {
  return units.filter(alive).slice().sort((a, b) =>
    b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
}

export function statusTags(u) {
  const tags = [];
  if (u.status.mark > 0) tags.push(['mark', '◎ Marked +' + '50% dmg taken']);
  if (u.status.wet > 0) tags.push(['wet', '≋ Wet — storm bait']);
  if (u.status.shield > 0) tags.push(['shield', '⛨ Shield ' + u.status.shield]);
  return tags;
}

export function beginUnitTurn(u) {
  u.moved = false; u.acted = false; u.moveLeft = u.move; u.bonusAtk = 0;
  if (u.cd > 0) u.cd--;
}
export function tickStatuses(u) {
  if (u.status.mark > 0) u.status.mark--;
  if (u.status.wet > 0) u.status.wet--;
}
