// ai.js — husk intents (telegraphed) and the enemy turn planner
import { moveRange, pathTo, manhattan, lineBlocked, terrainAt } from './map.js';
import { forecast } from './combat.js';
import { heroesOf } from './units.js';

// What a husk plans to do next, shown to the player as an intent icon:
// hunt the weakest reachable warden, prefer high ground and kelp cover.
export function planIntent(state, foe) {
  const heroes = heroesOf(state.units);
  if (!heroes.length) return null;
  const range = moveRange(state.map, { ...foe, moveLeft: foe.move }, state.units);
  let best = null;
  for (const tile of range.tiles.values()) {
    for (const hero of heroes) {
      const d = Math.abs(tile.x - hero.x) + Math.abs(tile.y - hero.y);
      if (d < foe.rMin || d > foe.rMax) continue;
      if (foe.rMax > 1 && lineBlocked(state.map, tile, hero)) continue;
      const f = forecast(state.map, state.units, foe, hero, tile);
      const terr = terrainAt(state.map, tile.x, tile.y);
      let score = f.dmg * (f.hit / 100) + (f.lethal ? 40 : 0) - hero.hp * 0.15;
      if (terr.high) score += 3;
      if (terr.cover) score += 3;
      if (hero.cls === 'mender') score += 2; // husks smell lantern oil
      if (!best || score > best.score) best = { tile, target: hero, score, forecast: f };
    }
  }
  if (best) return { kind: 'attack', target: best.target, tile: best.tile,
                     label: '⚔ ' + foe.name + ' → ' + best.target.name + ' (' + best.forecast.dmg + ' dmg, ' + best.forecast.hit + '%)' };
  // nobody in reach: advance on the nearest warden, ending on good ground
  const nearest = heroes.slice().sort((a, b) => manhattan(foe, a) - manhattan(foe, b))[0];
  let bestTile = { x: foe.x, y: foe.y }, bestScore = -Infinity;
  for (const tile of range.tiles.values()) {
    const terr = terrainAt(state.map, tile.x, tile.y);
    let score = -Math.abs(tile.x - nearest.x) - Math.abs(tile.y - nearest.y);
    if (terr.high) score += 1.5;
    if (terr.cover) score += 1.5;
    if (terr.hazard) score -= 2;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  return { kind: 'advance', target: nearest, tile: bestTile,
           label: '➤ ' + foe.name + ' advances on ' + nearest.name };
}

export function refreshIntents(state) {
  for (const u of state.units)
    if (u.side === 'enemy' && u.hp > 0) u.intent = planIntent(state, u);
}

// one enemy activation: follow the telegraphed plan (re-planned live so a
// moved warden is never hit by a stale intent), then strike if in range
export function planEnemyActivation(state, foe) {
  const plan = planIntent(state, foe);
  if (!plan) return { path: [], target: null };
  foe.moveLeft = foe.move;
  const range = moveRange(state.map, foe, state.units);
  const path = (plan.tile.x === foe.x && plan.tile.y === foe.y)
    ? [] : (pathTo(range, foe, plan.tile.x, plan.tile.y) || []);
  const end = path.length ? path[path.length - 1] : foe;
  let target = null;
  if (plan.kind === 'attack') {
    const d = Math.abs(end.x - plan.target.x) + Math.abs(end.y - plan.target.y);
    if (plan.target.hp > 0 && d >= foe.rMin && d <= foe.rMax &&
        (foe.rMax === 1 || !lineBlocked(state.map, end, plan.target))) target = plan.target;
  }
  return { path, target };
}
