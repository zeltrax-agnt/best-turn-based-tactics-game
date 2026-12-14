// SLUICEBOUND renderer: one readable canvas board. Big silhouettes,
// HP pips, intent badges, move/range overlays that never hide tiles.
import { COLS, ROWS } from './data-maps.js';
import { tileAt, unitAt, selected, reachableTiles, abilityTargets, forecastAttack, dist } from './engine-tactics.js';

export const TILE = 92;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

const TILE_STYLE = {
  '.': ['#2b4a5a', '#24404e'], '~': ['#14607e', '#0f5170'], '=': ['#083b63', '#062f50'],
  '^': ['#5a3a2b', '#4c3023'], 'G': ['#7a5c1e', '#664c16'], '#': ['#17262e', '#101b21'],
  '*': ['#3d6474', '#335664'], 'r': ['#2e5a45', '#274e3c'], '%': ['#4a4238', '#3f382f'],
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTile(ctx, state, x, y, t) {
  const px = x * TILE, py = y * TILE;
  const style = TILE_STYLE[tileAt(state, x, y)] || TILE_STYLE['.'];
  ctx.fillStyle = (x + y) % 2 ? style[0] : style[1];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(180,230,255,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const glyph = tileAt(state, x, y);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (glyph === '~' || glyph === '=') {
    ctx.strokeStyle = glyph === '=' ? 'rgba(120,220,255,0.75)' : 'rgba(140,225,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      const wy = py + 30 + i * 30 + Math.sin(t / 500 + x + i * 2) * 3;
      ctx.moveTo(px + 14, wy);
      ctx.quadraticCurveTo(px + 32, wy - 9, px + 46, wy);
      ctx.quadraticCurveTo(px + 60, wy + 9, px + 78, wy);
      ctx.stroke();
    }
    if (glyph === '=') {
      ctx.fillStyle = '#bdefff'; ctx.font = 'bold 15px system-ui';
      ctx.fillText('DEEP +3', px + TILE / 2, py + TILE - 13);
    }
  }
  if (glyph === '^') {
    ctx.fillStyle = '#2b1a12';
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 24, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 32 + i * 15, py + 30 - ((t / 40 + i * 17) % 18), 8 + i * 2, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd8b0'; ctx.font = 'bold 14px system-ui';
    ctx.fillText('STEAM +3', px + TILE / 2, py + TILE - 13);
  }
  if (glyph === 'G') {
    ctx.fillStyle = state.gatesOpen ? '#4cc9f0' : '#c99a2e';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 16 + i * 17, py + 10, 8, TILE - 20);
    ctx.fillStyle = '#fff3c4'; ctx.font = 'bold 14px system-ui';
    ctx.fillText(state.gatesOpen ? 'GATE OPEN' : 'SLUICE GATE', px + TILE / 2, py + TILE - 12);
  }
  if (glyph === '#') {
    ctx.fillStyle = '#22363f';
    ctx.fillRect(px + 8, py + 14, TILE - 16, TILE - 28);
    ctx.fillStyle = '#314e5b'; ctx.fillRect(px + 8, py + 14, TILE - 16, 10);
  }
  if (glyph === '*') {
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 17px system-ui';
    ctx.fillText('▲ HIGH +1', px + TILE / 2, py + TILE - 16);
  }
  if (glyph === 'r') {
    ctx.strokeStyle = '#7fbf8f'; ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 18 + i * 14, py + TILE - 10);
      ctx.quadraticCurveTo(px + 24 + i * 14, py + 38, px + 15 + i * 14, py + 16);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9f2d4'; ctx.font = 'bold 13px system-ui';
    ctx.fillText('COVER', px + TILE / 2, py + 13);
  }
  if (glyph === '%') {
    ctx.strokeStyle = '#d8c9a3'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 12, py + 20); ctx.lineTo(px + 42, py + 46); ctx.lineTo(px + 30, py + 74);
    ctx.moveTo(px + 42, py + 46); ctx.lineTo(px + 76, py + 34);
    ctx.stroke();
    ctx.fillStyle = '#ffe1a8'; ctx.font = 'bold 14px system-ui';
    ctx.fillText('⚠ FLOODS!', px + TILE / 2, py + TILE - 13);
  }
}

function drawUnit(ctx, state, u, t) {
  const cx = u.x * TILE + TILE / 2, cy = u.y * TILE + TILE / 2 + 4;
  const hero = u.side === 'hero';
  const sel = selected(state);
  const spent = hero && u.acted;
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  // shadow + body silhouette, distinct per side
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 30, 30, 9, 0, 0, 7); ctx.fill();
  const bob = Math.sin(t / 420 + u.id * 1.7) * 2;
  ctx.fillStyle = u.color;
  ctx.strokeStyle = hero ? '#eaffff' : '#2b0a14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (hero) { // rounded shield-body
    ctx.moveTo(cx, cy - 34 + bob);
    ctx.quadraticCurveTo(cx + 30, cy - 26 + bob, cx + 27, cy + 8 + bob);
    ctx.quadraticCurveTo(cx + 24, cy + 30 + bob, cx, cy + 36 + bob);
    ctx.quadraticCurveTo(cx - 24, cy + 30 + bob, cx - 27, cy + 8 + bob);
    ctx.quadraticCurveTo(cx - 30, cy - 26 + bob, cx, cy - 34 + bob);
  } else { // spiky drowned silhouette
    const spikes = u.kind === 'boss' ? 9 : 7;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 24 : 36;
      const px = cx + Math.cos(a) * r, py = cy + bob + Math.sin(a) * r * 1.05;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  // face + class glyph
  ctx.fillStyle = '#10222b';
  ctx.beginPath(); ctx.arc(cx, cy - 12 + bob, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx - 5, cy - 14 + bob, 2.6, 0, 7); ctx.arc(cx + 5, cy - 14 + bob, 2.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#10222b';
  ctx.font = '900 26px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(u.glyph, cx, cy + 16 + bob);
  ctx.restore();

  if (sel && sel.id === u.id) {
    ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t / 40;
    roundRect(ctx, u.x * TILE + 4, u.y * TILE + 4, TILE - 8, TILE - 8, 12); ctx.stroke();
    ctx.setLineDash([]);
  }
  // HP bar + number, shield, wet drop
  const bw = 64, bx = cx - bw / 2, by = u.y * TILE + 5;
  ctx.fillStyle = 'rgba(4,18,26,0.85)'; roundRect(ctx, bx - 2, by - 2, bw + 4, 15, 5); ctx.fill();
  ctx.fillStyle = hero ? '#2ee6a8' : '#ff5964';
  ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 8);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(u.hp + (u.shield ? ' +' + u.shield + '⛨' : '') + (u.wet ? ' 💧' : ''), cx, by + 5);
  // intent badge
  if (!hero && u.intent) {
    const label = u.intent.label;
    ctx.font = 'bold 14px system-ui';
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = '#c1121f';
    roundRect(ctx, cx - w / 2, u.y * TILE + TILE - 25, w, 21, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, cx, u.y * TILE + TILE - 14);
  }
  if (!hero && u.blind) {
    ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 14px system-ui';
    ctx.fillText('BLINDED', cx, u.y * TILE + TILE - 14);
  }
  if (hero && u.linked) {
    ctx.fillStyle = '#95d5b2'; ctx.font = 'bold 13px system-ui';
    ctx.fillText('LINK', cx, u.y * TILE + TILE - 13);
  }
}

export function drawBoard(ctx, state, t) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.85; if (state.shake < 0.4) state.shake = 0;
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y, t);

  const sel = selected(state);
  // enemy intent target tiles: red hatch under the prey
  for (const u of state.units) {
    if (u.dead || u.side !== 'foe' || !u.intent) continue;
    const px = u.intent.tx * TILE, py = u.intent.ty * TILE;
    ctx.fillStyle = 'rgba(255,40,60,0.20)';
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(255,70,90,0.9)'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
    ctx.fillStyle = '#ff8fa3'; ctx.font = '900 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('!', px + TILE - 14, py + 20);
  }
  // link lines between nearby heroes
  const hs = state.units.filter((u) => u.side === 'hero' && !u.dead);
  ctx.strokeStyle = 'rgba(149,213,178,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
    if (dist(hs[i], hs[j]) <= 2) {
      ctx.beginPath();
      ctx.moveTo(hs[i].x * TILE + TILE / 2, hs[i].y * TILE + TILE / 2);
      ctx.lineTo(hs[j].x * TILE + TILE / 2, hs[j].y * TILE + TILE / 2);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  if (sel && sel.side === 'hero' && state.phase === 'player' && !state.over) {
    if (!sel.moved) {
      for (const k of reachableTiles(state, sel).keys()) {
        const [x, y] = k.split(',').map(Number);
        ctx.fillStyle = 'rgba(120,230,255,0.30)';
        roundRect(ctx, x * TILE + 7, y * TILE + 7, TILE - 14, TILE - 14, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(190,245,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    if (state.ability) {
      for (const target of abilityTargets(state, sel, state.ability)) {
        ctx.fillStyle = 'rgba(255,209,102,0.38)';
        roundRect(ctx, target.x * TILE + 5, target.y * TILE + 5, TILE - 10, TILE - 10, 12); ctx.fill();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
        if (target.unit && target.unit.side === 'foe' && state.ability.dmg) {
          const fc = forecastAttack(state, sel, state.ability, target.unit);
          if (fc.push) {
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(target.x * TILE + TILE / 2, target.y * TILE + TILE / 2);
            ctx.lineTo(fc.push.x * TILE + TILE / 2, fc.push.y * TILE + TILE / 2);
            ctx.stroke();
            ctx.fillStyle = fc.push.hazard ? '#ff5964' : '#fff';
            ctx.beginPath(); ctx.arc(fc.push.x * TILE + TILE / 2, fc.push.y * TILE + TILE / 2, 13, 0, 7); ctx.fill();
            ctx.fillStyle = '#10222b'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center';
            ctx.fillText('»', fc.push.x * TILE + TILE / 2, fc.push.y * TILE + TILE / 2 + 1);
          }
        }
      }
    }
  }
  for (const mine of state.mines) {
    ctx.fillStyle = '#ffb703'; ctx.font = '900 30px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('✸', mine.x * TILE + TILE / 2, mine.y * TILE + TILE / 2);
  }
  // cursor
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
  roundRect(ctx, state.cursor.x * TILE + 2, state.cursor.y * TILE + 2, TILE - 4, TILE - 4, 10); ctx.stroke();

  const ordered = state.units.filter((u) => !u.dead).sort((a, b) => a.y - b.y);
  for (const u of ordered) drawUnit(ctx, state, u, t);

  // floating combat text
  state.floaters = state.floaters.filter((f) => f.t < 90);
  for (const f of state.floaters) {
    f.t++;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 90);
    ctx.fillStyle = f.color; ctx.font = '900 21px system-ui'; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4;
    const fx = f.x * TILE + TILE / 2, fy = f.y * TILE + 26 - f.t * 0.45;
    ctx.strokeText(f.text, fx, fy); ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
  return { x, y };
}
export { unitAt };
