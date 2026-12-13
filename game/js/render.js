// Emberfall Wardens — board rendering: tiles, overlays, unit tokens, intents.
// Overlays are inset rings + dots so the board and terrain stay readable.
import { COLS, ROWS, TERRAIN, key } from './config.js';
import { statusBadges } from './units.js';

const TERRAIN_CLASS = { '.': 't-plain', F: 't-forest', H: 't-high', L: 't-lava', B: 't-bridge', S: 't-spring', W: 't-rock', '*': 't-beacon' };
let tileEls = [];
let unitEls = new Map();

export function buildBoard(state, onTile) {
  const board = document.getElementById('board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;
  tileEls = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = state.mission.rows[y][x];
    const t = TERRAIN[ch];
    const el = document.createElement('div');
    el.className = 'tile ' + TERRAIN_CLASS[ch] + ((x + y) % 2 ? ' alt' : '');
    el.dataset.x = x; el.dataset.y = y;
    el.title = t.name + ' — ' + t.note;
    if (t.icon) el.innerHTML = `<span class="ticon">${t.icon}</span>`;
    if (t.label) el.innerHTML += `<span class="tlabel">${t.label}</span>`;
    el.addEventListener('click', () => onTile(x, y));
    el.addEventListener('mouseenter', () => onTile(x, y, true));
    board.appendChild(el);
    tileEls.push(el);
  }
  unitEls = new Map();
  document.querySelectorAll('#board-wrap .unit').forEach(e => e.remove());
}

export function tileCenter(x, y) {
  const wrap = document.getElementById('board-wrap');
  return { px: (x + 0.5) / COLS * wrap.clientWidth, py: (y + 0.5) / ROWS * wrap.clientHeight };
}

export function renderBoard(state, view) {
  for (const el of tileEls) {
    const x = +el.dataset.x, y = +el.dataset.y, k = key(x, y);
    el.classList.toggle('move-ok', view.moveTiles.has(k));
    el.classList.toggle('atk-ok', view.atkTiles.has(k));
    el.classList.toggle('aoe-ok', view.aoeTiles.has(k));
    el.classList.toggle('heal-ok', view.healTiles.has(k));
    el.classList.toggle('path', view.pathTiles.has(k));
    el.classList.toggle('cursor', state.cursor.x === x && state.cursor.y === y);
  }
  const wrap = document.getElementById('board-wrap');
  const seen = new Set();
  for (const u of state.units) {
    if (u.hp <= 0) continue;
    seen.add(u.id);
    let el = unitEls.get(u.id);
    if (!el) {
      el = document.createElement('div');
      el.innerHTML = `<div class="badges"></div><div class="intent hidden"></div>
        <div class="body"></div><div class="uname"></div>
        <div class="hpbar"><div class="hpfill"></div></div>`;
      wrap.appendChild(el);
      unitEls.set(u.id, el);
    }
    const { px, py } = tileCenter(u.x, u.y);
    el.className = 'unit' + (u.side === 'foe' ? ' foe' : '') + (u.boss ? ' boss' : '')
      + (state.selected === u ? ' selected' : '')
      + (view.targetIds.has(u.id) ? ' targetable' : '')
      + (u.side === 'player' && u.acted && state.phase === 'player' ? ' acted' : '')
      + (u.flash ? ' flash' : '');
    el.style.left = px + 'px';
    el.style.top = py + 'px';
    const body = el.querySelector('.body');
    body.style.background = `linear-gradient(160deg, ${u.color}, ${u.color}99)`;
    body.textContent = u.icon;
    el.querySelector('.uname').textContent = u.name + ' ' + Math.max(0, u.hp) + '♥';
    el.querySelector('.hpfill').style.width = Math.max(0, u.hp / u.maxHp * 100) + '%';
    el.querySelector('.badges').innerHTML = statusBadges(u).map(b => `<span class="badge">${b}</span>`).join('');
    const intent = el.querySelector('.intent');
    if (u.side === 'foe' && u.intent && state.phase === 'player') {
      intent.textContent = '⚔' + (u.intent.beacon ? '🗼' : u.intent.name);
      intent.title = u.name + ' intends to hunt ' + u.intent.name;
      intent.classList.remove('hidden');
    } else intent.classList.add('hidden');
  }
  for (const [id, el] of unitEls) if (!seen.has(id)) { el.remove(); unitEls.delete(id); }
  renderIntents(state);
}

function renderIntents(state) {
  const svg = document.getElementById('intent-layer');
  const wrap = document.getElementById('board-wrap');
  svg.setAttribute('viewBox', `0 0 ${wrap.clientWidth} ${wrap.clientHeight}`);
  let html = '<defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">'
    + '<path d="M0,0 L7,3 L0,6 Z" fill="#ff8a7a"/></marker></defs>';
  if (state.phase === 'player') {
    for (const foe of state.units.filter(u => u.side === 'foe' && u.hp > 0 && u.intent)) {
      const a = tileCenter(foe.x, foe.y);
      const b = tileCenter(foe.intent.x, foe.intent.y);
      html += `<line x1="${a.px}" y1="${a.py}" x2="${b.px}" y2="${b.py}" stroke="#ff5a4e" `
        + `stroke-width="2.5" stroke-dasharray="7 6" opacity="0.55" marker-end="url(#ah)"/>`;
    }
  }
  svg.innerHTML = html;
}

export function floatText(x, y, text, color) {
  const layer = document.getElementById('float-layer');
  const { px, py } = tileCenter(x, y);
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.left = px + 'px';
  el.style.top = (py - 34) + 'px';
  el.style.color = color;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

export function shakeBoard() {
  const wrap = document.getElementById('board-wrap');
  wrap.classList.remove('shake');
  void wrap.offsetWidth;
  wrap.classList.add('shake');
}

export function banner(text, ms = 1100) {
  const el = document.getElementById('phase-banner');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(banner._t);
  banner._t = setTimeout(() => el.classList.add('hidden'), ms);
}

export function comboBanner(text, ms = 1600) {
  const el = document.getElementById('combo-banner');
  el.textContent = '★ COMBO: ' + text + ' ★';
  el.classList.remove('hidden');
  clearTimeout(comboBanner._t);
  comboBanner._t = setTimeout(() => el.classList.add('hidden'), ms);
}
