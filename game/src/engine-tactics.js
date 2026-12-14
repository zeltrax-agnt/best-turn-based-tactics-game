// SLUICEBOUND engine: board state, movement, damage forecast,
// telegraphed enemy intents, displacement, gates, tide clock, links.
import { COLS, ROWS, HERO_CLASSES, ENEMY_KINDS, CHAPTERS } from './data-maps.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
function makeUnit(side, kind, x, y) {
  const base = side === 'hero' ? HERO_CLASSES[kind] : ENEMY_KINDS[kind];
  return {
    id: nextId++, side, kind, x, y, hp: base.hp, maxHp: base.hp,
    move: base.move, moved: false, acted: false, shield: 0,
    wet: false, blind: false, linked: false, dead: false, intent: null,
    name: base.name, glyph: base.glyph, color: base.color,
  };
}

export function newGame(chapterIndex) {
  const ch = CHAPTERS[chapterIndex];
  const terrain = [];
  for (let y = 0; y < ROWS; y++) {
    terrain.push([]);
    for (let x = 0; x < COLS; x++) terrain[y].push(ch.map[y][x]);
  }
  const units = [];
  ch.heroes.forEach((kind, i) => units.push(makeUnit('hero', kind, ch.spawns[i][0], ch.spawns[i][1])));
  ch.foes.forEach(([kind, x, y]) => units.push(makeUnit('foe', kind, x, y)));
  const state = {
    chapter: chapterIndex, terrain, units, round: 1, phase: 'player',
    selectedId: units[0].id, ability: null, combo: 0, surges: 0,
    tideIn: ch.tideEvery, gatesOpen: false, mines: [], log: [],
    floaters: [], shake: 0, over: null, undoStack: [], kills: 0,
    cursor: { x: units[0].x, y: units[0].y }, hover: null,
  };
  refreshWet(state);
  planIntents(state);
  log(state, ch.name + ' — ' + ch.goal);
  log(state, 'Red badges = enemy intent. Shove foes into deep water and steam!');
  return state;
}

export function log(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 7);
}
export function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#fff', t: 0 });
}
export const tileAt = (state, x, y) => (inBoard(x, y) ? state.terrain[y][x] : '#');
export const unitAt = (state, x, y) => state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
export const heroes = (state) => state.units.filter((u) => u.side === 'hero' && !u.dead);
export const foes = (state) => state.units.filter((u) => u.side === 'foe' && !u.dead);
export const selected = (state) => state.units.find((u) => u.id === state.selectedId) || null;

export function isWetTile(state, x, y) {
  const t = tileAt(state, x, y);
  return t === '~' || t === '=' || (state.gatesOpen && t === 'G');
}
function refreshWet(state) {
  for (const u of state.units) if (!u.dead && isWetTile(state, u.x, u.y)) u.wet = true;
}
function moveCost(state, x, y) {
  const t = tileAt(state, x, y);
  if (t === '#' || t === 'G') return Infinity;
  if (t === '~' || t === 'r') return 2;
  if (t === '=') return 3;
  return 1;
}

// Breadth-first reachable tiles with terrain costs; foes block, allies pass.
export function reachableTiles(state, unit) {
  const seen = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [{ x: unit.x, y: unit.y, c: 0 }];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = moveCost(state, nx, ny);
      if (!isFinite(step)) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.c + step;
      if (cost > unit.move) continue;
      if (seen.has(key(nx, ny)) && seen.get(key(nx, ny)) <= cost) continue;
      seen.set(key(nx, ny), cost);
      queue.push({ x: nx, y: ny, c: cost });
    }
  }
  for (const [k] of seen) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(state, x, y);
    if (occ && occ.id !== unit.id) seen.delete(k);
  }
  return seen;
}

export function abilityTargets(state, unit, ability) {
  const out = [];
  if (ability.gate) {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
      if (tileAt(state, x, y) === 'G') out.push({ x, y });
    return out;
  }
  if (ability.mine) {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
      if (dist(unit, { x, y }) <= ability.range && !unitAt(state, x, y) && moveCost(state, x, y) < Infinity) out.push({ x, y });
    return out;
  }
  for (const u of state.units) {
    if (u.dead || u.id === unit.id) continue;
    if (dist(unit, u) > ability.range) continue;
    if (ability.ally && u.side !== 'hero') continue;
    if (!ability.ally && !ability.swap && u.side !== 'foe') continue;
    out.push({ x: u.x, y: u.y, unit: u });
  }
  return out;
}

// Where a pushed unit ends up, and what the landing does to it.
export function pushPreview(state, unit, fromX, fromY, tiles) {
  const dx = Math.sign(unit.x - fromX), dy = Math.sign(unit.y - fromY);
  const resist = ENEMY_KINDS[unit.kind]?.pushResist || 0;
  let steps = Math.max(0, tiles - resist + (unit.wet && tiles >= 3 ? 1 : 0));
  let x = unit.x, y = unit.y, blocked = false;
  while (steps-- > 0) {
    const nx = x + dx, ny = y + dy;
    if (!inBoard(nx, ny) || tileAt(state, nx, ny) === '#' || tileAt(state, nx, ny) === 'G' || unitAt(state, nx, ny)) {
      blocked = true; break;
    }
    x = nx; y = ny;
  }
  const t = tileAt(state, x, y);
  const hazard = t === '=' ? 3 : t === '^' ? 3 : 0;
  return { x, y, blocked, hazard, hazardName: t === '=' ? 'DEEP WATER +3' : t === '^' ? 'STEAM VENT +3' : '' };
}

// Full forecast shown before committing: damage, chain, push, kill.
export function forecastAttack(state, unit, ability, target) {
  const lines = [];
  let dmg = ability.dmg || 0;
  if (ability.id === 'cut' && target.wet) { dmg += 2; lines.push('wet target +2'); }
  if (tileAt(state, unit.x, unit.y) === '*') { dmg += 1; lines.push('high stone +1'); }
  if (tileAt(state, target.x, target.y) === 'r' && dmg > 0) { dmg = Math.max(1, dmg - 1); lines.push('reeds cover −1'); }
  const linked = heroes(state).some((h) => h.id !== unit.id && dist(h, unit) <= 2);
  const linkDmg = linked && dmg > 0 ? 2 : 0;
  if (linkDmg) lines.push('LINK follow-up +2');
  let push = null;
  if (ability.push) {
    push = pushPreview(state, target, unit.x, unit.y, ability.push);
    if (push.hazard) lines.push(push.hazardName);
    if (push.blocked) lines.push('slams the wall +1');
  }
  const chain = [];
  if (ability.chain) {
    for (const f of foes(state)) {
      if (f.id !== target.id && f.wet && dist(f, target) <= 1) chain.push(f);
    }
    if (chain.length) lines.push('chains to ' + chain.length + ' wet foe' + (chain.length > 1 ? 's' : ''));
    if (!target.wet) lines.push('target dry — wet it for chains');
  }
  const total = dmg + linkDmg + (push ? push.hazard + (push.blocked ? 1 : 0) : 0);
  return { dmg, linkDmg, total, push, chain, lines, kills: total >= target.hp + target.shield };
}

function hurt(state, unit, amount, why) {
  if (amount <= 0 || unit.dead) return;
  const absorbed = Math.min(unit.shield, amount);
  unit.shield -= absorbed;
  unit.hp -= amount - absorbed;
  floater(state, unit.x, unit.y, '-' + amount + (why ? ' ' + why : ''), unit.side === 'hero' ? '#ff8fa3' : '#ffe66d');
  if (unit.hp <= 0) {
    unit.dead = true; unit.hp = 0;
    floater(state, unit.x, unit.y, unit.side === 'foe' ? 'SUNK!' : 'DOWN!', '#ffffff');
    if (unit.side === 'foe') { state.kills++; state.combo = Math.min(6, state.combo + 2); }
    log(state, unit.name + (unit.side === 'foe' ? ' sinks beneath the sluice.' : ' is down!'));
  }
  checkEnd(state);
}

function checkEnd(state) {
  if (state.over) return;
  if (foes(state).length === 0) {
    state.over = 'win';
    log(state, 'The sluice is ours. Chapter clear!');
  } else if (heroes(state).length === 0) {
    state.over = 'lose';
    log(state, 'The tide takes the crew…');
  }
}

function bumpCombo(state, amount) {
  state.combo += amount;
  if (state.combo >= 6) {
    state.combo = 0; state.surges++;
    log(state, 'COMBO FULL — SURGE! Every hero may act again.');
    for (const h of heroes(state)) { h.acted = false; h.moved = false; }
  }
}

export function moveHero(state, unit, x, y) {
  state.undoStack.push({ id: unit.id, x: unit.x, y: unit.y });
  unit.x = x; unit.y = y; unit.moved = true;
  state.cursor = { x, y };
  if (isWetTile(state, x, y)) unit.wet = true;
  triggerMines(state);
}

export function undoMove(state) {
  const last = state.undoStack.pop();
  if (!last) return false;
  const unit = state.units.find((u) => u.id === last.id);
  if (!unit || unit.acted) return false;
  unit.x = last.x; unit.y = last.y; unit.moved = false;
  state.selectedId = unit.id;
  log(state, 'Move undone — ' + unit.name + ' steps back.');
  return true;
}

function triggerMines(state) {
  for (const mine of state.mines) {
    if (mine.spent) continue;
    const victim = foes(state).find((f) => dist(f, mine) <= 1);
    if (victim) {
      mine.spent = true;
      floater(state, mine.x, mine.y, 'MINE!', '#ffb703');
      hurt(state, victim, 4, 'mine');
      const p = pushPreview(state, victim, mine.x, mine.y, 2);
      victim.x = p.x; victim.y = p.y;
      if (p.hazard) hurt(state, victim, p.hazard, 'hazard');
    }
  }
  state.mines = state.mines.filter((m) => !m.spent);
}

export function useAbility(state, unit, ability, tx, ty) {
  const target = unitAt(state, tx, ty);
  unit.acted = true;
  state.ability = null;
  state.undoStack = state.undoStack.filter((s) => s.id !== unit.id);
  if (ability.gate) {
    state.gatesOpen = !state.gatesOpen;
    floater(state, tx, ty, state.gatesOpen ? 'GATES OPEN!' : 'GATES SHUT', '#4cc9f0');
    log(state, state.gatesOpen
      ? 'Sluice gates OPEN — the row floods, foes go wet and slide further.'
      : 'Sluice gates shut. The water settles.');
    if (state.gatesOpen) {
      for (const f of foes(state)) if (Math.abs(f.y - ty) <= 1) { f.wet = true; hurt(state, f, 1, 'flood'); }
      for (const h of heroes(state)) if (Math.abs(h.y - ty) <= 1) h.wet = true;
    }
    bumpCombo(state, 1);
    return;
  }
  if (ability.mine) {
    state.mines.push({ x: tx, y: ty, spent: false });
    floater(state, tx, ty, 'MINE SET', '#ffb703');
    log(state, 'Pressure mine planted. Lure them close.');
    return;
  }
  if (!target) return;
  if (ability.heal) {
    target.hp = Math.min(target.maxHp, target.hp + ability.heal);
    target.linked = true; unit.linked = true;
    floater(state, target.x, target.y, '+' + ability.heal + ' LINK', '#95d5b2');
    log(state, unit.name + ' mends ' + target.name + '. They are LINKED.');
    return;
  }
  if (ability.id === 'guard') {
    target.shield += 4; target.linked = true; unit.linked = true;
    floater(state, target.x, target.y, '+4 SHIELD LINK', '#ffd166');
    log(state, unit.name + ' guards ' + target.name + '. LINKED.');
    return;
  }
  if (ability.swap) {
    const ux = unit.x, uy = unit.y;
    unit.x = target.x; unit.y = target.y; target.x = ux; target.y = uy;
    floater(state, target.x, target.y, 'SWAPPED!', '#06d6a0');
    log(state, unit.name + ' swaps currents with ' + target.name + '.');
    const t = tileAt(state, target.x, target.y);
    if (t === '=' || t === '^') hurt(state, target, 3, t === '=' ? 'deep' : 'steam');
    if (target.side === 'foe') bumpCombo(state, 1);
    triggerMines(state);
    return;
  }
  const fc = forecastAttack(state, unit, ability, target);
  hurt(state, target, fc.dmg, '');
  if (fc.linkDmg && !target.dead) { hurt(state, target, fc.linkDmg, 'LINK'); bumpCombo(state, 1); }
  for (const chained of fc.chain) hurt(state, chained, 3, 'chain');
  if (fc.chain.length) bumpCombo(state, fc.chain.length);
  if (ability.blind && !target.dead) {
    target.blind = true; target.intent = null;
    floater(state, target.x, target.y, 'BLINDED — intent cancelled', '#ffe66d');
    log(state, target.name + ' is blinded. Its telegraphed move is cancelled.');
  }
  if (ability.push && !target.dead) {
    const p = pushPreview(state, target, unit.x, unit.y, ability.push);
    target.x = p.x; target.y = p.y;
    if (p.blocked) hurt(state, target, 1, 'wall');
    if (p.hazard) { hurt(state, target, p.hazard, p.hazardName); bumpCombo(state, 2); }
    if (isWetTile(state, target.x, target.y)) target.wet = true;
    log(state, target.name + ' is shoved to ' + (p.hazardName || 'a new tile') + '.');
  }
  if (ability.pull && !target.dead) {
    const dx = Math.sign(unit.x - target.x), dy = Math.sign(unit.y - target.y);
    for (let i = 0; i < ability.pull; i++) {
      const nx = target.x + dx, ny = target.y + dy;
      if (!inBoard(nx, ny) || unitAt(state, nx, ny) || tileAt(state, nx, ny) === '#') break;
      target.x = nx; target.y = ny;
    }
    floater(state, target.x, target.y, 'PULLED!', '#c77dff');
    const t = tileAt(state, target.x, target.y);
    if (t === '=' || t === '^') hurt(state, target, 3, 'hazard');
  }
  if (ability.id === 'cut' && target.dead) { unit.moved = false; log(state, 'Undertow kill — Tideblade may move again!'); }
  triggerMines(state);
  checkEnd(state);
}

// ---- Telegraphed enemy intents -------------------------------------
export function planIntents(state) {
  for (const foe of foes(state)) {
    if (foe.blind) { foe.intent = null; continue; }
    const kind = ENEMY_KINDS[foe.kind];
    const targets = heroes(state).slice().sort((a, b) => dist(foe, a) - dist(foe, b) || a.hp - b.hp);
    const prey = foe.kind === 'wraith'
      ? heroes(state).slice().sort((a, b) => a.hp - b.hp)[0]
      : targets[0];
    if (!prey) { foe.intent = null; continue; }
    foe.intent = {
      kind: kind.intent, targetId: prey.id, tx: prey.x, ty: prey.y,
      dmg: kind.dmg, range: kind.range,
      label: { strike: '⚔ strike ' + kind.dmg, shoot: '➶ shoot ' + kind.dmg, lunge: '» lunge ' + kind.dmg,
        hex: '✦ hex wet+' + kind.dmg, blink: '◐ blink ' + kind.dmg, slam: '⬇ slam ' + kind.dmg,
        zap: 'ϟ zap ' + kind.dmg, flood: '♛ FLOOD ' + kind.dmg }[kind.intent],
    };
  }
}

function stepToward(state, unit, tx, ty, steps) {
  for (let i = 0; i < steps; i++) {
    if (dist(unit, { x: tx, y: ty }) <= ENEMY_KINDS[unit.kind].range) break;
    let best = null, bestScore = dist(unit, { x: tx, y: ty });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = unit.x + dx, ny = unit.y + dy;
      if (!inBoard(nx, ny) || moveCost(state, nx, ny) === Infinity || unitAt(state, nx, ny)) continue;
      const score = dist({ x: nx, y: ny }, { x: tx, y: ty }) + (tileAt(state, nx, ny) === '=' ? 2 : 0);
      if (score < bestScore) { bestScore = score; best = { x: nx, y: ny }; }
    }
    if (!best) break;
    unit.x = best.x; unit.y = best.y;
  }
  if (isWetTile(state, unit.x, unit.y)) unit.wet = true;
}

export function endPlayerTurn(state) {
  if (state.over) return;
  state.phase = 'enemy';
  state.ability = null;
  // Steam vents burst on even rounds; deep water bites everyone.
  if (state.round % 2 === 0) {
    for (const u of state.units) {
      if (!u.dead && tileAt(state, u.x, u.y) === '^') hurt(state, u, 3, 'STEAM');
    }
    log(state, 'Steam vents burst!');
  }
  for (const u of state.units) {
    if (!u.dead && tileAt(state, u.x, u.y) === '=') hurt(state, u, 2, 'deep');
  }
  for (const foe of foes(state)) {
    if (state.over) break;
    if (foe.blind) { foe.blind = false; floater(state, foe.x, foe.y, 'still blind', '#ccc'); continue; }
    const intent = foe.intent;
    if (!intent) continue;
    const prey = state.units.find((u) => u.id === intent.targetId && !u.dead);
    if (foe.kind === 'boss' && state.round % 2 === 0) {
      state.gatesOpen = !state.gatesOpen;
      floater(state, foe.x, foe.y, 'REVENANT WORKS THE GATES!', '#ff1744');
      for (const h of heroes(state)) { h.wet = true; hurt(state, h, 1, 'flood'); }
    }
    if (foe.kind === 'wraith' && prey) {
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: prey.x + dx, y: prey.y + dy }))
        .filter((p) => inBoard(p.x, p.y) && !unitAt(state, p.x, p.y) && moveCost(state, p.x, p.y) < Infinity);
      if (spots.length) { foe.x = spots[0].x; foe.y = spots[0].y; floater(state, foe.x, foe.y, 'BLINK!', '#90e0ef'); }
    } else if (prey) {
      stepToward(state, foe, prey.x, prey.y, foe.move);
    }
    triggerMines(state);
    if (foe.dead || !prey || prey.dead) continue;
    if (dist(foe, prey) <= intent.range) {
      let dmg = intent.dmg;
      if (tileAt(state, prey.x, prey.y) === 'r') dmg = Math.max(1, dmg - 1);
      hurt(state, prey, dmg, foe.name);
      if (foe.kind === 'cultist') { prey.wet = true; floater(state, prey.x, prey.y, 'WET!', '#9d4edd'); }
      if (foe.kind === 'eel' && prey.wet) {
        for (const h of heroes(state)) if (h.id !== prey.id && h.wet && dist(h, prey) <= 1) hurt(state, h, 2, 'chain');
      }
      if (foe.kind === 'brute') {
        const p = pushPreview(state, prey, foe.x, foe.y, 1);
        prey.x = p.x; prey.y = p.y;
      }
    } else {
      floater(state, foe.x, foe.y, 'intent dodged!', '#95d5b2');
    }
  }
  // Tide clock: cracked and low tiles flood.
  state.tideIn--;
  if (state.tideIn <= 0) {
    state.tideIn = CHAPTERS[state.chapter].tideEvery;
    let flooded = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (state.terrain[y][x] === '%') { state.terrain[y][x] = '='; flooded++; }
    }
    if (!flooded) {
      const y = ROWS - 1 - ((state.round / 2 | 0) % 2);
      for (let x = 0; x < COLS; x++) if (state.terrain[y][x] === '.') state.terrain[y][x] = '~';
    }
    state.shake = 6;
    log(state, '🌊 THE TIDE RISES — low ground floods! Wet units slide and chain.');
    for (const u of state.units) if (!u.dead && isWetTile(state, u.x, u.y)) u.wet = true;
  }
  state.round++;
  state.phase = 'player';
  for (const h of heroes(state)) { h.moved = false; h.acted = false; }
  const first = heroes(state).find((h) => !h.acted);
  if (first) state.selectedId = first.id;
  planIntents(state);
  checkEnd(state);
}
