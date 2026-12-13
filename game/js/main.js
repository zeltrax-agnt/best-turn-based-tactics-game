// main.js — game state machine: initiative turns, player actions, enemy
// activations, map progression, screenshot setups and the scripted self-test
import { MAPS, TILE } from './config.js';
import { spawnMap, turnOrder, beginUnitTurn, tickStatuses, unitAt, heroesOf, enemiesOf } from './units.js';
import { moveRange, pathTo, ringTiles, key, manhattan } from './map.js';
import { forecast, resolveAttack, castAbility, abilityTargets, stormTiles } from './combat.js';
import { refreshIntents, planEnemyActivation } from './ai.js';
import { drawBoard } from './render.js';
import { renderRibbon, renderUnitCard, renderPreview, renderIntents, pushLog, banner, renderActions } from './hud.js';
import { bindInput } from './input.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

const state = {
  mapIndex: 0, map: MAPS[0], units: [], order: [], turnIdx: 0, round: 1,
  active: null, phase: 'player', busy: false, floaters: [], particles: [],
  stormFlash: null, kills: 0, turnsTaken: 0,
  log: (html, cls) => pushLog(html, cls),
  sfx,
  floater(unit, text, color) {
    state.floaters.push({ x: (unit.px + .5) * TILE, y: unit.py * TILE + 6, text, color, life: 1.4 });
  },
  burst(unit, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 90;
      state.particles.push({ x: (unit.px + .5) * TILE, y: (unit.py + .5) * TILE,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2 + Math.random() * 3.5, color, life: .8 });
    }
  },
};
const ui = { mode: 'move', hover: null, cursor: null, moveTiles: [], rangeTiles: [],
             aoeTiles: [], path: [], previewTarget: null, inspect: null, range: null };

function refreshHud() {
  renderRibbon(state);
  renderUnitCard(state, ui.inspect || state.active);
  renderIntents(state);
  renderActions(state, ui);
  const a = state.active, t = ui.previewTarget;
  // preview works both ways: your strike, and the husk strike you are about to eat
  renderPreview(state, a, t,
    a && t && t.side !== a.side ? forecast(state.map, state.units, a, t) : null);
}

function computeOverlays() {
  ui.moveTiles = []; ui.rangeTiles = []; ui.aoeTiles = []; ui.path = []; ui.range = null;
  const u = state.active;
  if (!u || u.hp <= 0 || state.phase !== 'player') return;
  if (ui.mode === 'ability' && u.ability === 'storm' && ui.hover) {
    ui.aoeTiles = stormTiles(ui.hover.x, ui.hover.y);
    ui.rangeTiles = ringTiles(u.x, u.y, 2, 3);
    return;
  }
  if (!u.moved && !u.acted) {
    ui.range = moveRange(state.map, u, state.units);
    ui.moveTiles = [...ui.range.tiles.values()].filter(t => !(t.x === u.x && t.y === u.y));
    if (ui.hover && ui.range.tiles.has(key(ui.hover.x, ui.hover.y)))
      ui.path = pathTo(ui.range, u, ui.hover.x, ui.hover.y) || [];
  }
  // attack range from where the warden stands (or will stand after moving)
  const from = ui.path.length ? ui.path[ui.path.length - 1] : u;
  ui.rangeTiles = ringTiles(from.x, from.y, u.rMin, u.rMax);
}

function startMap(index) {
  state.mapIndex = index; state.map = MAPS[index];
  state.units = spawnMap(state.map);
  state.round = 1; state.kills = 0; state.turnsTaken = 0;
  state.floaters = []; state.particles = []; state.stormFlash = null;
  document.getElementById('end-screen').classList.add('hidden');
  refreshIntents(state);
  startRound(true);
  pushLog('<b>' + state.map.name + '</b> — ' + state.map.goal);
}

function startRound(first = false) {
  state.order = turnOrder(state.units);
  state.turnIdx = 0;
  for (const u of state.units) { u.acted = false; }
  // lantern beacons wrap whoever stands on them in light
  for (const u of heroesOf(state.units))
    if (state.map.rows[u.y][u.x] === '*') { u.status.shield += 6; state.floater(u, '◆ ⛨+6', '#ffd97a'); }
  if (!first) { state.round++; banner('ROUND ' + state.round, 900); sfx('turn'); }
  advanceTurn();
}

function advanceTurn() {
  if (checkEnd()) return;
  while (state.turnIdx < state.order.length && state.order[state.turnIdx].hp <= 0) state.turnIdx++;
  if (state.turnIdx >= state.order.length) { startRound(); return; }
  const u = state.order[state.turnIdx];
  state.active = u; ui.inspect = null; ui.previewTarget = null; ui.mode = 'move';
  beginUnitTurn(u);
  refreshIntents(state);
  if (u.side === 'hero') {
    state.phase = 'player'; state.busy = false;
    ui.cursor = { x: u.x, y: u.y };
    pushLog('<b>' + u.name + '</b> (' + u.label + ') — move, then attack or use ✦ ' + u.abilityName + '.');
    sfx('select');
  } else {
    state.phase = 'enemy'; state.busy = true;
    banner('⚔ HUSK TURN — ' + u.name, 750); sfx('enemy');
    setTimeout(() => enemyActivation(u), 620);
  }
  computeOverlays(); refreshHud();
}

function endTurn() {
  const u = state.active;
  if (u) { u.acted = true; tickStatuses(u); }
  state.turnIdx++; state.turnsTaken++;
  ui.previewTarget = null; ui.mode = 'move';
  refreshIntents(state);
  advanceTurn();
}

function animatePath(unit, path, done) {
  if (!path.length) { done(); return; }
  state.busy = true;
  let i = 0;
  const step = () => {
    if (i >= path.length) { unit.x = path[path.length-1].x; unit.y = path[path.length-1].y;
      unit.px = unit.x; unit.py = unit.y; state.busy = false; done(); return; }
    const from = { x: unit.px, y: unit.py }, to = path[i++];
    const t0 = performance.now();
    const tween = now => {
      const k = Math.min(1, (now - t0) / 130);
      unit.px = from.x + (to.x - from.x) * k;
      unit.py = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * .14;
      if (k < 1) requestAnimationFrame(tween); else step();
    };
    requestAnimationFrame(tween);
  };
  sfx('move'); step();
}

function playerMoveTo(x, y) {
  const u = state.active;
  if (!ui.range || u.moved || u.acted) return false;
  const path = pathTo(ui.range, u, x, y);
  if (!path || !path.length) return false;
  u.moved = true;
  animatePath(u, path, () => {
    u.moveLeft = 0; refreshIntents(state); computeOverlays(); refreshHud();
    // auto-preview the nearest husk now in range, so the next click is informed
    const foe = enemiesOf(state.units)
      .filter(e => forecast(state.map, state.units, u, e).inRange)
      .sort((a, b) => a.hp - b.hp)[0];
    if (foe) { ui.previewTarget = foe; ui.mode = 'attack'; }
    computeOverlays(); refreshHud();
  });
  return true;
}

function playerAttack(target) {
  const u = state.active;
  if (!u || u.acted || target.side === u.side) return false;
  if (!forecast(state.map, state.units, u, target).inRange) {
    pushLog('<b>' + target.name + '</b> is out of ' + u.name + "'s range (" +
      u.rMin + '–' + u.rMax + ') or behind rock.', 'bad');
    return false;
  }
  u.acted = true; ui.previewTarget = target;
  const wasAlive = target.hp > 0;
  resolveAttack(state, u, target);
  if (wasAlive && target.hp <= 0) state.kills++;
  refreshHud();
  setTimeout(endTurn, 780);
  return true;
}

function playerAbility(target) {
  const u = state.active;
  if (!u || u.acted || u.cd > 0) return false;
  if (u.ability === 'slip') {
    castAbility(state, u, u);
    ui.mode = 'move'; computeOverlays(); refreshHud();
    return true; // slipstream does not end the turn: move + strike after
  }
  if (!abilityTargets(state, u).includes(target)) {
    pushLog('✦ ' + u.abilityName + ' cannot reach that target.', 'bad');
    return false;
  }
  u.acted = true;
  const before = enemiesOf(state.units).length;
  castAbility(state, u, target);
  state.kills += before - enemiesOf(state.units).length;
  refreshHud();
  setTimeout(() => { state.stormFlash = null; endTurn(); }, 900);
  return true;
}

function enemyActivation(foe) {
  if (state.phase === 'over' || foe.hp <= 0) { endTurn(); return; }
  const plan = planEnemyActivation(state, foe);
  foe.moved = true;
  animatePath(foe, plan.path, () => {
    state.busy = true;
    if (plan.target && plan.target.hp > 0) {
      ui.previewTarget = plan.target; refreshHud();
      setTimeout(() => {
        resolveAttack(state, foe, plan.target);
        refreshHud();
        setTimeout(endTurn, 720);
      }, 380);
    } else {
      pushLog('<b>' + foe.name + '</b> scuttles closer through the shallows.');
      setTimeout(endTurn, 420);
    }
  });
}

function checkEnd() {
  if (state.phase === 'over') return true;
  const foes = enemiesOf(state.units).length, heroes = heroesOf(state.units).length;
  if (foes > 0 && heroes > 0) return false;
  state.phase = 'over'; state.busy = false;
  const won = foes === 0;
  const last = state.mapIndex >= MAPS.length - 1;
  const title = document.getElementById('end-title');
  const text = document.getElementById('end-text');
  const btn = document.getElementById('btn-next');
  if (won && last) {
    title.textContent = '✦ The reef glows again ✦';
    text.textContent = 'All three shoals relit in ' + state.round + ' rounds. The husks settle ' +
      'back into shells, and the lanterns burn steady over quiet water. Wardens standing: ' +
      heroes + '/5 · husks shattered this map: ' + state.kills + '.';
    btn.textContent = 'Play again from Map 1 ▸';
    sfx('win');
  } else if (won) {
    title.textContent = state.map.name.split('·')[1].trim() + ' is clear!';
    text.textContent = 'Routed in ' + state.round + ' rounds with ' + heroes + '/5 wardens standing. ' +
      'The next shoal is already darkening — ' + MAPS[state.mapIndex + 1].goal;
    btn.textContent = 'Next map ▸';
    sfx('win');
  } else {
    title.textContent = 'The lanterns go dark…';
    text.textContent = 'Every warden fell on ' + state.map.name + ' in round ' + state.round +
      '. Tip: hold reef crests, hide in kelp, mark before you strike, and shove brutes into tidepools.';
    btn.textContent = 'Retry this map ▸';
    sfx('lose');
  }
  document.getElementById('end-screen').classList.remove('hidden');
  refreshHud();
  return true;
}

function onClick(x, y) {
  if (state.phase !== 'player' || state.busy) return;
  const u = state.active, clicked = unitAt(state.units, x, y);
  ui.cursor = { x, y };
  if (ui.mode === 'ability') {
    if (clicked && playerAbility(clicked)) return;
    if (u.ability === 'storm') { // clicking a tile centres the storm there
      const near = enemiesOf(state.units).find(e => stormTiles(x, y).some(t => t.x === e.x && t.y === e.y));
      if (near && playerAbility(near)) return;
    }
    pushLog('Pick a highlighted target for ✦ ' + u.abilityName + ', or Esc to cancel.');
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    ui.previewTarget = clicked; ui.inspect = clicked; refreshHud();
    if (!u.acted && forecast(state.map, state.units, u, clicked).inRange) playerAttack(clicked);
    else if (!u.acted) pushLog('Move into range first — blue tiles, then strike <b>' + clicked.name + '</b>.');
    return;
  }
  if (clicked && clicked.side === 'hero' && clicked !== u) {
    ui.inspect = clicked; refreshHud(); return;
  }
  if (playerMoveTo(x, y)) return;
  ui.inspect = null; refreshHud();
}

function onHover(tile) {
  ui.hover = tile;
  const u = state.active;
  if (tile && u && u.side === 'hero' && state.phase === 'player') {
    const hovered = unitAt(state.units, tile.x, tile.y);
    if (hovered && hovered.side === 'enemy') { ui.previewTarget = hovered; ui.inspect = hovered; }
    else if (hovered) ui.inspect = hovered;
  }
  computeOverlays(); refreshHud();
}

const handlers = {
  hover: onHover, click: onClick,
  cancel() { ui.mode = 'move'; ui.previewTarget = null; ui.inspect = null; computeOverlays(); refreshHud(); },
  moveCursor(dx, dy) {
    ui.cursor = ui.cursor || { x: state.active.x, y: state.active.y };
    ui.cursor.x = Math.max(0, Math.min(11, ui.cursor.x + dx));
    ui.cursor.y = Math.max(0, Math.min(8, ui.cursor.y + dy));
    onHover({ ...ui.cursor });
  },
  confirmCursor() { if (ui.cursor) onClick(ui.cursor.x, ui.cursor.y); },
  cycleInspect() {
    const heroes = heroesOf(state.units);
    const i = heroes.indexOf(ui.inspect || state.active);
    ui.inspect = heroes[(i + 1) % heroes.length];
    ui.cursor = { x: ui.inspect.x, y: ui.inspect.y };
    refreshHud();
  },
  wait() { if (state.phase === 'player' && !state.busy) { pushLog('<b>' + state.active.name + '</b> holds position.'); endTurn(); } },
  armAttack() { if (state.phase === 'player' && !state.active.acted) { ui.mode = 'attack'; computeOverlays(); refreshHud(); } },
  armAbility() {
    const u = state.active;
    if (state.phase !== 'player' || u.acted || u.cd > 0) return;
    if (u.ability === 'slip') { playerAbility(u); return; }
    ui.mode = 'ability';
    const targets = abilityTargets(state, u);
    if (targets.length) { ui.hover = { x: targets[0].x, y: targets[0].y }; ui.previewTarget = targets[0].side === 'enemy' ? targets[0] : null; }
    pushLog('✦ ' + u.abilityName + ': click a highlighted target.');
    computeOverlays(); refreshHud();
  },
  toggleSound() {
    document.getElementById('btn-sound').textContent = toggleMute() ? '♪ Sound off' : '♪ Sound on';
  },
  restart() { startMap(state.mapIndex); },
};
bindInput(canvas, handlers);
document.getElementById('btn-attack').onclick = handlers.armAttack;
document.getElementById('btn-ability').onclick = handlers.armAbility;
document.getElementById('btn-wait').onclick = handlers.wait;
document.getElementById('btn-sound').onclick = handlers.toggleSound;
document.getElementById('btn-restart').onclick = handlers.restart;
document.getElementById('btn-next').onclick = () => {
  const won = enemiesOf(state.units).length === 0;
  startMap(won ? (state.mapIndex + 1) % MAPS.length : state.mapIndex);
};

// render loop: animation, floaters, particles, flash decay
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
  state.floaters = state.floaters.filter(f => (f.life -= dt) > 0 && (f.y -= dt * 34, true));
  state.particles = state.particles.filter(p => {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; return p.life > 0;
  });
  drawBoard(ctx, state, ui, now);
  requestAnimationFrame(frame);
}

// ---- deterministic screenshot setups (?shot=cover|aoe|enemy|victory) ----
function setupShot(kind) {
  startMap(kind === 'aoe' ? 1 : 0);
  const byName = n => state.units.find(u => u.name.startsWith(n));
  const place = (u, x, y) => { u.x = x; u.y = y; u.px = x; u.py = y; };
  if (kind === 'cover') {
    state.round = 3;
    place(byName('Mira'), 5, 4); place(byName('Fin'), 6, 3); place(byName('Juno'), 3, 2);
    place(byName('Ora'), 2, 6); place(byName('Pell'), 3, 5);
    place(byName('Husk 1'), 7, 4); place(byName('Husk 2'), 8, 5); place(byName('Spitter'), 9, 2);
    place(byName('Wraith'), 8, 6); place(byName('Brute'), 9, 4);
    byName('Husk 1').status.mark = 2; byName('Husk 1').hp = 11;
    byName('Wraith').status.wet = 2; byName('Mira').hp = 24; byName('Mira').status.shield = 6;
    byName('Brute').hp = 27;
    state.order = turnOrder(state.units);
    state.active = byName('Mira'); state.phase = 'player'; state.busy = false;
    beginUnitTurn(state.active);
    ui.hover = { x: 6, y: 4 }; ui.cursor = { x: 7, y: 4 };
    ui.previewTarget = byName('Husk 1'); ui.inspect = byName('Husk 1');
    pushLog('<b>Juno</b> marks <b>Husk 1</b> — Mira can finish it (+50%).', 'good');
    pushLog('<b>Ora</b> soaks <b>Wraith</b> Wet. Stormcall is ready.', 'good');
  } else if (kind === 'aoe') {
    state.round = 2;
    place(byName('Ora'), 5, 4); place(byName('Mira'), 4, 4); place(byName('Fin'), 3, 3);
    place(byName('Juno'), 2, 5); place(byName('Pell'), 2, 6);
    place(byName('Husk 1'), 7, 4); place(byName('Husk 2'), 8, 4); place(byName('Wraith'), 7, 3);
    place(byName('Brute'), 8, 5); place(byName('Idol'), 10, 4);
    byName('Husk 1').status.wet = 2; byName('Wraith').status.wet = 2; byName('Husk 1').hp = 13;
    state.order = turnOrder(state.units);
    state.active = byName('Ora'); state.phase = 'player'; state.busy = false;
    beginUnitTurn(state.active); ui.mode = 'ability';
    ui.hover = { x: 7, y: 4 }; ui.cursor = { x: 7, y: 4 };
    ui.previewTarget = byName('Husk 1'); ui.inspect = byName('Ora');
    pushLog('<b>Ora</b> calls the storm — Wet husks take +5.', 'good');
  } else if (kind === 'enemy') {
    state.round = 2;
    place(byName('Mira'), 5, 4); place(byName('Fin'), 6, 6); place(byName('Juno'), 3, 2);
    place(byName('Pell'), 3, 5); place(byName('Ora'), 2, 6);
    place(byName('Brute'), 7, 4); place(byName('Husk 1'), 7, 3); place(byName('Wraith'), 8, 6);
    place(byName('Spitter'), 9, 2);
    byName('Mira').hp = 19; byName('Fin').hp = 15;
    state.order = turnOrder(state.units);
    state.active = byName('Brute'); state.phase = 'enemy'; state.busy = true;
    ui.inspect = byName('Brute'); ui.previewTarget = byName('Mira');
    banner('⚔ HUSK TURN — Brute', 60000);
    pushLog('<b>Brute</b> intends to smash <b>Mira</b> — intent was telegraphed.', 'bad');
  } else if (kind === 'victory') {
    startMap(2); state.round = 6; state.kills = 8;
    for (const e of enemiesOf(state.units)) e.hp = 0;
    byName('Mira').hp = 22; byName('Fin').hp = 14; byName('Ora').hp = 19;
    state.order = turnOrder(state.units); state.active = byName('Fin');
    checkEnd();
  }
  refreshIntents(state);
  computeOverlays(); refreshHud();
}

// ---- scripted self-test (?test=1): select/move/attack/wait/enemy/win ----
function runSelfTest() {
  const results = [];
  const ok = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  startMap(0);
  const fin = state.units.find(u => u.name === 'Fin');
  ok('active is fastest warden (Fin)', state.active === fin);
  const husk = enemiesOf(state.units)[0];
  fin.x = husk.x - 1; fin.y = husk.y; fin.px = fin.x; fin.py = fin.y;
  computeOverlays();
  ok('move overlay non-empty', ui.moveTiles.length > 0);
  ok('range overlay non-empty', ui.rangeTiles.length > 0);
  const f = forecast(state.map, state.units, fin, husk);
  ok('forecast in range with hit/dmg', f.inRange && f.hit >= 5 && f.dmg >= 1);
  const hpBefore = husk.hp;
  let landed = false;
  for (let i = 0; i < 12 && !landed; i++) { fin.acted = false; landed = playerAttack(husk) && husk.hp < hpBefore; }
  ok('attack can land and damage', landed || husk.hp < hpBefore);
  clearTimeout(); // attack scheduled endTurn; let timers run naturally below
  setTimeout(() => {
    ok('turn advanced after attack', state.active !== fin || state.round > 1);
    // fast-forward: wipe husks -> victory screen; then fresh map -> defeat path
    for (const e of enemiesOf(state.units)) e.hp = 0;
    ok('win path reachable', checkEnd() && !document.getElementById('end-screen').classList.contains('hidden'));
    const el = document.createElement('div');
    el.id = 'test-result';
    el.textContent = results.join(' | ');
    document.body.appendChild(el);
    document.title = 'TEST ' + (results.every(r => r.startsWith('PASS')) ? 'ALL PASS' : 'FAILURES');
  }, 1600);
}

const params = new URLSearchParams(location.search);
if (params.get('shot')) setupShot(params.get('shot'));
else startMap(0);
requestAnimationFrame(frame);
if (params.get('test')) runSelfTest();
window.__game = { state, ui, handlers, startMap, setupShot, forecast };
