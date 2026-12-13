// Emberfall Wardens — movement ranges, damage forecast and strike resolution.
// The forecast is the heart of the game feel: every number the player sees
// before committing, and every miss explains itself afterwards.
import { COLS, ROWS, TERRAIN, TUNING, key, inBounds, dist, clamp } from './config.js';

export function unitAt(state, x, y) {
  return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain move costs; foes block, allies can be passed through.
export function moveRange(state, unit) {
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, c: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = TERRAIN[state.mission.rows[y][x]];
      if (t.blocked) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.side !== unit.side) continue;
      const c = cur.c + t.move;
      if (c > unit.move) continue;
      if (c < (cost.get(key(x, y)) ?? 99)) {
        cost.set(key(x, y), c);
        prev.set(key(x, y), key(cur.x, cur.y));
        queue.push({ x, y, c });
      }
    }
  }
  // Cannot end on an occupied tile (except own start).
  for (const k of [...cost.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(state, x, y);
    if (occ && occ !== unit) cost.delete(k);
  }
  return { cost, prev };
}

export function pathTo(range, unit, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && k !== key(unit.x, unit.y)) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.prev.get(k);
  }
  return path;
}

// Tiles a unit could strike from where it stands (for range overlays).
export function strikeTiles(unit) {
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= unit.minRange && d <= unit.maxRange) out.push({ x, y });
  }
  return out;
}

export function terrainOf(state, u) {
  return TERRAIN[state.mission.rows[u.y][u.x]];
}

// Full pre-commit forecast: hit%, damage, crit, counter, terrain + combo notes.
export function forecast(state, atk, def, opts = {}) {
  const aT = terrainOf(state, atk);
  const dT = terrainOf(state, def);
  const notes = [];
  let hit = atk.hit;
  if (state.mission.rows[atk.y][atk.x] === 'H') { hit += 15; notes.push('High ground +15% hit, +1 dmg'); }
  if (dT.hit) { hit += dT.hit; notes.push(dT.name + ' cover ' + dT.hit + '% hit'); }
  let dmg = Math.max(1, atk.atk - def.def - dT.def);
  if (state.mission.rows[atk.y][atk.x] === 'H') dmg += 1;
  if (dT.def) notes.push(dT.name + ' +' + dT.def + ' DEF');
  let combo = null;
  if (def.status.mark && atk.side === 'player') {
    dmg += TUNING.markBonus; hit = 100; combo = 'MARK → EXECUTE +' + TUNING.markBonus;
    notes.push('Marked: +' + TUNING.markBonus + ' dmg, cannot miss');
  }
  const fiery = atk.cls === 'pyro' || opts.fire;
  if (def.status.oil && fiery) {
    dmg += TUNING.oilIgniteBonus; combo = 'OIL → IGNITE +' + TUNING.oilIgniteBonus;
    notes.push('Oiled target ignites: +' + TUNING.oilIgniteBonus + ' dmg + burn');
  }
  hit = clamp(hit, 5, 100);
  const d = dist(atk, def);
  const canCounter = def.hp > dmg && d >= def.minRange && d <= def.maxRange && def.status.stun === 0;
  let counter = 0, counterHit = 0;
  if (canCounter) {
    counter = Math.max(1, Math.round((def.atk - atk.def - aT.def) * TUNING.counterScale));
    counterHit = clamp(def.hit + (dT.hit || 0), 5, 100);
    if (atk.status.shield > 0) notes.push('Shielded: counter blunted, foe takes ' + TUNING.shieldCounter);
  }
  return {
    hit, dmg, dmgMax: dmg + TUNING.critBonus, crit: TUNING.critChance,
    counter, counterHit, lethal: dmg >= def.hp, combo, notes: [...new Set(notes)],
    missReason: dT.hit ? dT.name + ' cover' : 'the ash wind',
  };
}

// Resolve one strike; returns an event the UI animates and logs.
export function resolveStrike(state, atk, def, rng, opts = {}) {
  const fc = forecast(state, atk, def, opts);
  const roll = Math.floor(rng() * 100) + 1;
  const ev = { atk, def, fc, roll, hit: roll <= fc.hit, crit: false, dmg: 0, killed: false, counterDmg: 0 };
  if (ev.hit) {
    ev.crit = rng() * 100 < fc.crit;
    ev.dmg = fc.dmg + (ev.crit ? TUNING.critBonus : 0);
    def.hp -= ev.dmg;
    if (def.status.mark && atk.side === 'player') def.status.mark = false;
    if (def.status.oil && (atk.cls === 'pyro' || opts.fire)) {
      def.status.oil = false; def.status.burn = Math.max(def.status.burn, 2);
    }
    if (atk.cls === 'pyro') def.status.burn = Math.max(def.status.burn, 2);
    ev.killed = def.hp <= 0;
  }
  if (!ev.killed && fc.counter > 0 && rng() * 100 < fc.counterHit) {
    ev.counterDmg = atk.status.shield > 0 ? Math.ceil(fc.counter / 2) : fc.counter;
    atk.hp -= ev.counterDmg;
    if (atk.status.shield > 0 && dist(atk, def) === 1) {
      def.hp -= TUNING.shieldCounter;
      ev.shieldCounter = TUNING.shieldCounter;
      ev.killed = def.hp <= 0;
    }
  }
  return ev;
}
