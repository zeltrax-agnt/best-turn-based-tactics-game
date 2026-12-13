// Emberfall Wardens — enemy intent telegraphs and the enemy phase brain.
// Intents are computed at the start of the player turn so every foe shows
// who it hunts (icon + arrow) before it moves: no surprise deaths.
import { dist, key } from './config.js';
import { moveRange, unitAt, forecast } from './combat.js';
import { beaconTile } from './maps.js';

export function pickTarget(state, foe) {
  const players = state.units.filter(u => u.side === 'player' && u.hp > 0);
  if (!players.length) return null;
  const beacon = state.mission.kind === 'defend' ? beaconTile(state.mission) : null;
  // Beacon hunters: fast foes beeline for the beacon in the defence mission.
  if (beacon && (foe.cls === 'stinger' || foe.cls === 'husk')) {
    return { beacon: true, x: beacon.x, y: beacon.y, name: 'the Beacon' };
  }
  // Otherwise: best expected damage, preferring wounded and soft targets.
  let best = null, bestScore = -1e9;
  for (const p of players) {
    const d = dist(foe, p);
    let score = -d * 3 - p.hp * 0.35 + (p.cls === 'pyro' || p.cls === 'archer' ? 5 : 0);
    if (d <= foe.move + foe.maxRange) score += 40;
    if (p.hp <= foe.atk) score += 25; // finish wounded wardens
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

export function refreshIntents(state) {
  for (const foe of state.units.filter(u => u.side === 'foe' && u.hp > 0)) {
    foe.intent = foe.status.stun > 0 ? null : pickTarget(state, foe);
  }
}

// Best tile for a foe: in strike range of its target if possible, else the
// reachable tile that closes distance while preferring cover/high ground.
export function planMove(state, foe) {
  const target = foe.intent || pickTarget(state, foe);
  if (!target) return { x: foe.x, y: foe.y, target: null, strike: null };
  const range = moveRange(state, foe);
  let best = { x: foe.x, y: foe.y }, bestScore = -1e9;
  for (const k of range.cost.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    const terr = state.mission.rows[y][x];
    let score = -d * 10;
    if (terr === 'F') score += 6;
    if (terr === 'H') score += 7;
    if (terr === 'L') score -= 30;
    if (terr === 'S') score += foe.hp < foe.maxHp * 0.5 ? 10 : 1; // wounded foes seek springs
    if (!target.beacon && d >= foe.minRange && d <= foe.maxRange) {
      const ghost = { ...foe, x, y };
      const fc = forecast(state, ghost, target);
      score += 100 + fc.dmg * 2 + (fc.lethal ? 60 : 0) - fc.counter;
    }
    if (target.beacon && d === 1) score += 120; // adjacent: can strike the beacon
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  }
  const d = Math.abs(best.x - target.x) + Math.abs(best.y - target.y);
  const strike = !target.beacon && d >= foe.minRange && d <= foe.maxRange ? target : null;
  const beaconStrike = target.beacon && d === 1;
  return { x: best.x, y: best.y, target, strike, beaconStrike };
}

export function freeTileNear(state, x, y) {
  for (let r = 1; r <= 3; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= 12 || ny >= 9) continue;
      if (state.mission.rows[ny][nx] === 'W' || state.mission.rows[ny][nx] === '*') continue;
      if (!unitAt(state, nx, ny)) return { x: nx, y: ny };
    }
  }
  return null;
}
export { key };
