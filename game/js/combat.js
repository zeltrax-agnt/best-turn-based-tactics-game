// combat.js — damage forecast with reasons, attack resolution, abilities, combos
import { terrainAt, manhattan, lineBlocked } from './map.js';
import { unitAt } from './units.js';

export function flankBonus(map, units, attacker, defender) {
  if (attacker.rMax > 1) return 0;
  const allyAdjacent = units.some(u => u.hp > 0 && u !== attacker && u.side === attacker.side &&
    manhattan(u, defender) === 1);
  if (!allyAdjacent) return 0;
  return attacker.cls === 'scout' ? 5 : 2;
}

// The full preview the player sees before committing: hit, damage, crit,
// counter, and WHY — every modifier named so a miss never feels random.
export function forecast(map, units, attacker, defender, from = attacker) {
  const aTerr = terrainAt(map, from.x, from.y);
  const dTerr = terrainAt(map, defender.x, defender.y);
  const reasons = [];
  let hit = attacker.hit;
  if (aTerr.high && !dTerr.high) { hit += 15; reasons.push('+15 hit: reef crest above target'); }
  if (dTerr.cover) { hit -= 25; reasons.push('−25 hit: kelp cover hides target'); }
  if (dTerr.high && !aTerr.high) { hit -= 10; reasons.push('−10 hit: target holds high ground'); }
  const flank = flankBonus(map, units, attacker, defender);
  if (flank) { hit += 10; reasons.push('+10 hit & +' + flank + ' dmg: flanking with an ally'); }
  if (defender.status.mark > 0) reasons.push('Marked: +50% damage taken');
  if (defender.status.wet > 0 && attacker.cls === 'tidecaller') reasons.push('Wet target: splash bites deeper');
  hit = Math.max(5, Math.min(100, hit));

  let dmg = attacker.atk + (attacker.bonusAtk || 0) - defender.def + flank;
  if (aTerr.high && !dTerr.high) dmg += 2;
  if (defender.status.mark > 0) dmg = Math.round(dmg * 1.5);
  if (defender.status.wet > 0 && attacker.cls === 'tidecaller') dmg += 3;
  dmg = Math.max(1, dmg);
  const crit = Math.round(dmg * 1.5);

  const dist = Math.abs(from.x - defender.x) + Math.abs(from.y - defender.y);
  const inRange = dist >= attacker.rMin && dist <= attacker.rMax &&
    (attacker.rMax === 1 || !lineBlocked(map, from, defender));
  let counter = null;
  const back = manhattan(defender, from);
  if (back >= defender.rMin && back <= defender.rMax &&
      (defender.rMax === 1 || !lineBlocked(map, defender, from))) {
    const cHit = Math.max(5, Math.min(100, defender.hit - (aTerr.cover ? 25 : 0)));
    counter = { hit: cHit, dmg: Math.max(1, Math.round((defender.atk - attacker.def) * 0.7)) };
  }
  return { hit, dmg, crit, critChance: 15, counter, reasons, inRange, lethal: dmg >= defender.hp + defender.status.shield };
}

export function applyDamage(state, target, amount, sourceLabel) {
  let left = amount;
  if (target.status.shield > 0) {
    const absorbed = Math.min(target.status.shield, left);
    target.status.shield -= absorbed; left -= absorbed;
    if (absorbed) state.floater(target, '⛨ −' + absorbed, '#7ee08a');
  }
  target.hp = Math.max(0, target.hp - left);
  target.flash = 1;
  state.floater(target, '−' + amount, target.side === 'hero' ? '#ff8a8a' : '#ffd97a');
  state.burst(target, target.side === 'hero' ? '#ff6b6b' : '#ffb340');
  if (target.hp <= 0) {
    state.log('<b>' + target.name + '</b> shatters into shells!', target.side === 'enemy' ? 'good' : 'bad');
    state.burst(target, '#ffffff', 26);
  }
  return left;
}

// resolve one attack; returns a summary the log and floaters narrate
export function resolveAttack(state, attacker, defender, rng = Math.random) {
  const f = forecast(state.map, state.units, attacker, defender);
  const roll = Math.floor(rng() * 100) + 1;
  if (roll > f.hit) {
    const why = terrainAt(state.map, defender.x, defender.y).cover
      ? 'kelp cover swallowed the blow'
      : terrainAt(state.map, defender.x, defender.y).high
        ? 'the high reef turned it aside' : 'it glanced off wet shell';
    state.floater(defender, 'MISS', '#bcd8e4');
    state.log('<b>' + attacker.name + '</b> misses <b>' + defender.name + '</b> (' + roll + ' vs ' + f.hit + '% — ' + why + ').');
    state.sfx('miss');
    return { hit: false, roll, forecast: f };
  }
  const isCrit = rng() * 100 < f.critChance;
  const dmg = isCrit ? f.crit : f.dmg;
  state.sfx(isCrit ? 'crit' : 'hit');
  if (isCrit) state.floater(defender, 'CRIT!', '#ffdf5e');
  applyDamage(state, defender, dmg, attacker.name);
  state.log('<b>' + attacker.name + '</b> hits <b>' + defender.name + '</b> for <b>' + dmg + '</b>' +
    (isCrit ? ' (critical!)' : '') + (defender.status.mark > 0 ? ' — mark pays off' : '') + '.',
    attacker.side === 'hero' ? 'good' : 'bad');
  if (attacker.cls === 'tidecaller' && defender.hp > 0) {
    defender.status.wet = 2;
    state.floater(defender, '≋ WET', '#6fc3ff');
  }
  if (attacker.cls === 'brute' && defender.hp > 0) pushUnit(state, attacker, defender, 1);
  // counterattack, if the defender still stands and can reach back
  if (defender.hp > 0 && f.counter) {
    const cRoll = Math.floor(rng() * 100) + 1;
    if (cRoll <= f.counter.hit) {
      applyDamage(state, attacker, f.counter.dmg, defender.name);
      state.log('<b>' + defender.name + '</b> counters for <b>' + f.counter.dmg + '</b>.');
    } else {
      state.floater(attacker, 'counter misses', '#bcd8e4');
    }
  }
  return { hit: true, crit: isCrit, dmg, roll, forecast: f };
}

// shove a unit away; rock and tidepools turn a push into bonus damage
export function pushUnit(state, pusher, target, distance) {
  const dx = Math.sign(target.x - pusher.x), dy = Math.sign(target.y - pusher.y);
  let moved = 0;
  for (let i = 0; i < distance; i++) {
    const nx = target.x + dx, ny = target.y + dy;
    const t = terrainAt(state.map, nx, ny);
    if (t.blocked || unitAt(state.units, nx, ny)) {
      applyDamage(state, target, 4, 'impact');
      state.log('<b>' + target.name + '</b> slams into ' + (t.blocked ? 'basalt rock' : 'another husk') + ' (+4).', 'good');
      break;
    }
    target.x = nx; target.y = ny; moved++;
    if (t.hazard) {
      applyDamage(state, target, 4, 'tidepool');
      state.log('<b>' + target.name + '</b> is shoved into a tidepool (+4, now Wet)!', 'good');
      target.status.wet = 2;
    }
  }
  target.px = target.x; target.py = target.y;
  return moved;
}

// ability targeting shapes, shared by input, render and the AI-free preview
export function abilityTargets(state, unit) {
  const foes = state.units.filter(u => u.hp > 0 && u.side !== unit.side);
  const allies = state.units.filter(u => u.hp > 0 && u.side === unit.side);
  switch (unit.ability) {
    case 'push': return foes.filter(u => manhattan(unit, u) === 1);
    case 'mark': return foes.filter(u => { const d = manhattan(unit, u); return d >= 1 && d <= 3 && !lineBlocked(state.map, unit, u); });
    case 'mend': return allies.filter(u => manhattan(unit, u) <= 3);
    case 'storm': return foes.filter(u => { const d = manhattan(unit, u); return d >= 2 && d <= 3; });
    case 'slip': return [unit];
    default: return [];
  }
}
export function stormTiles(x, y) {
  return [{x,y},{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}]
    .filter(t => t.x >= 0 && t.y >= 0 && t.x < 12 && t.y < 9);
}

export function castAbility(state, unit, target) {
  unit.cd = unit.cdMax;
  state.sfx('ability');
  switch (unit.ability) {
    case 'push': {
      applyDamage(state, target, 4, unit.name);
      state.log('<b>' + unit.name + '</b> Bulwark Pushes <b>' + target.name + '</b>!', 'good');
      if (target.hp > 0) pushUnit(state, unit, target, 2);
      break;
    }
    case 'mark': {
      target.status.mark = 2;
      applyDamage(state, target, 3, unit.name);
      state.floater(target, '◎ MARKED', '#ffd97a');
      state.log('<b>' + unit.name + '</b> marks <b>' + target.name + '</b> — allies deal +50% to it.', 'good');
      break;
    }
    case 'mend': {
      const healed = Math.min(10, target.maxHp - target.hp);
      target.hp += healed; target.status.shield += 6;
      state.floater(target, '+' + healed + ' ⛨6', '#7ee08a');
      state.burst(target, '#7ee08a', 16);
      state.log('<b>' + unit.name + '</b> mends <b>' + target.name + '</b> (+' + healed + ' HP, +6 shield).', 'good');
      break;
    }
    case 'storm': {
      const tiles = stormTiles(target.x, target.y);
      state.stormFlash = tiles;
      for (const t of tiles) {
        const u = unitAt(state.units, t.x, t.y);
        if (!u || u.side === unit.side) continue;
        const dmg = 7 + (u.status.wet > 0 ? 5 : 0);
        state.log('Stormcall strikes <b>' + u.name + '</b> for <b>' + dmg + '</b>' +
          (u.status.wet > 0 ? ' (Wet bonus!)' : '') + '.', 'good');
        applyDamage(state, u, dmg, unit.name);
      }
      break;
    }
    case 'slip': {
      unit.moveLeft += 4; unit.bonusAtk += 4; unit.moved = false;
      state.floater(unit, '≋ SLIPSTREAM', '#ffe066');
      state.log('<b>' + unit.name + '</b> rides the slipstream: +4 move, +4 attack.', 'good');
      break;
    }
  }
}
