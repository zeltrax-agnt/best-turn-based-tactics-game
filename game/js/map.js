// map.js — terrain lookup, Dijkstra movement range, paths, line of sight
import { COLS, ROWS, TERRAIN } from './config.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(map, x, y) {
  if (!inBoard(x, y)) return TERRAIN['#'];
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}
export function terrainChar(map, x, y) { return inBoard(x, y) ? map.rows[y][x] : '#'; }

// Dijkstra over terrain costs; occupied tiles block, allies may be passed through
export function moveRange(map, unit, units) {
  const occupied = new Map(units.filter(u => u.hp > 0 && u !== unit).map(u => [key(u.x, u.y), u]));
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const t = terrainAt(map, nx, ny);
      if (t.blocked) continue;
      const occ = occupied.get(key(nx, ny));
      if (occ && occ.side !== unit.side) continue; // cannot pass through enemies
      const nd = cur.d + t.cost;
      if (nd > unit.moveLeft) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  // landing tiles: reachable and not occupied by anyone
  const tiles = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (!occupied.has(k)) tiles.set(k, { x, y, cost: d });
  }
  return { tiles, prev, dist };
}

export function pathTo(range, unit, tx, ty) {
  const path = [];
  let k = key(tx, ty);
  if (!range.tiles.has(k)) return null;
  while (k !== key(unit.x, unit.y)) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    k = range.prev.get(k);
    if (!k) return null;
  }
  return path;
}

// every tile whose manhattan distance from (x,y) is inside [rMin, rMax]
export function ringTiles(x, y, rMin, rMax) {
  const out = [];
  for (let ty = y - rMax; ty <= y + rMax; ty++)
    for (let tx = x - rMax; tx <= x + rMax; tx++) {
      if (!inBoard(tx, ty)) continue;
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= rMin && d <= rMax) out.push({ x: tx, y: ty });
    }
  return out;
}

// rocks block ranged shots; sampled along the straight line between centres
export function lineBlocked(map, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 4;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + (b.x - a.x) * i / steps);
    const y = Math.round(a.y + (b.y - a.y) * i / steps);
    if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y) && terrainAt(map, x, y).blocked) return true;
  }
  return false;
}
