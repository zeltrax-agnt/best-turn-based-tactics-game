// render.js — canvas board: terrain, overlays that never hide it, unit
// silhouettes per class, intent icons, floaters and particles
import { COLS, ROWS, TILE, TERRAIN } from './config.js';
import { terrainChar } from './map.js';

const hash = (x, y, n) => { let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };

function drawTerrain(ctx, state, t) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = terrainChar(state.map, x, y), terr = TERRAIN[ch];
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = (x + y) % 2 ? terr.color : shade(terr.color, 8);
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(10,35,50,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
    // deterministic decoration so the reef reads as a place, not a spreadsheet
    ctx.save(); ctx.translate(px, py);
    if (ch === '.') { ctx.fillStyle = 'rgba(120,90,40,.35)';
      for (let i = 0; i < 3; i++) ctx.fillRect(8 + hash(x,y,i) * 46, 8 + hash(y,x,i) * 46, 3, 3); }
    if (ch === '=') { ctx.strokeStyle = 'rgba(60,35,15,.55)'; ctx.lineWidth = 3;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, i * 16); ctx.lineTo(TILE, i * 16); ctx.stroke(); } }
    if (ch === '^') { ctx.fillStyle = '#f4a582';
      ctx.beginPath(); ctx.moveTo(10, 50); ctx.lineTo(32, 12); ctx.lineTo(54, 50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff0e2'; ctx.beginPath(); ctx.moveTo(24, 28); ctx.lineTo(32, 12); ctx.lineTo(40, 28); ctx.closePath(); ctx.fill();
      label(ctx, '▲ HIGH', '#7a2f16'); }
    if (ch === '~') { ctx.strokeStyle = '#57c79b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const bx = 12 + i * 13, sway = Math.sin(t / 700 + x + i) * 4;
        ctx.beginPath(); ctx.moveTo(bx, 56); ctx.quadraticCurveTo(bx + sway, 34, bx + sway * 1.6, 14); ctx.stroke(); }
      label(ctx, '≋ COVER', '#c9f5e2'); }
    if (ch === 'o') { ctx.fillStyle = '#79cbe8';
      ctx.beginPath(); ctx.ellipse(32, 34, 24, 17, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(32, 34, 14 + Math.sin(t / 500 + x) * 3, 9, 0, 0, 7); ctx.stroke();
      label(ctx, '◎ POOL', '#083a52'); }
    if (ch === '#') { ctx.fillStyle = '#5c5c6e';
      ctx.beginPath(); ctx.moveTo(6,58); ctx.lineTo(14,18); ctx.lineTo(34,6); ctx.lineTo(54,22); ctx.lineTo(58,58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a7a90'; ctx.beginPath(); ctx.moveTo(14,18); ctx.lineTo(34,6); ctx.lineTo(40,30); ctx.lineTo(22,38); ctx.closePath(); ctx.fill(); }
    if (ch === '*') { const glow = .55 + Math.sin(t / 420 + x * 2) * .2;
      const g = ctx.createRadialGradient(32, 30, 2, 32, 30, 32);
      g.addColorStop(0, 'rgba(255,220,120,' + glow + ')'); g.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, TILE, TILE);
      ctx.fillStyle = '#8a5f00'; ctx.fillRect(28, 34, 8, 20);
      ctx.fillStyle = '#ffcf4d'; ctx.beginPath(); ctx.arc(32, 26, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a5f00'; ctx.lineWidth = 2.5; ctx.stroke();
      label(ctx, '◆ BEACON', '#6a4800'); }
    ctx.restore();
  }
}
function label(ctx, text, color) {
  ctx.fillStyle = color; ctx.font = '900 9.5px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(text, 32, 61);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + amt), g = Math.min(255, (n >> 8 & 255) + amt), b = Math.min(255, (n & 255) + amt);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function tileOverlay(ctx, tiles, fill, stroke) {
  for (const t of tiles) {
    ctx.fillStyle = fill; ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = stroke; ctx.lineWidth = 2.5;
    ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
  }
}

function drawShape(ctx, u, cx, cy, r) {
  ctx.beginPath();
  switch (u.shape) {
    case 'shield': ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * .85, cy - r * .55); ctx.lineTo(cx + r * .85, cy + r * .25);
      ctx.quadraticCurveTo(cx + r * .85, cy + r * .9, cx, cy + r); ctx.quadraticCurveTo(cx - r * .85, cy + r * .9, cx - r * .85, cy + r * .25);
      ctx.lineTo(cx - r * .85, cy - r * .55); break;
    case 'spear': ctx.moveTo(cx, cy - r * 1.15); ctx.lineTo(cx + r * .8, cy + r * .8); ctx.lineTo(cx, cy + r * .45); ctx.lineTo(cx - r * .8, cy + r * .8); break;
    case 'lantern': ctx.arc(cx, cy, r * .92, 0, 7); break;
    case 'wave': ctx.moveTo(cx - r, cy + r * .6); ctx.quadraticCurveTo(cx - r * .4, cy - r * 1.1, cx + r * .25, cy - r * .35);
      ctx.quadraticCurveTo(cx + r * .8, cy + r * .25, cx + r, cy + r * .6); ctx.lineTo(cx + r, cy + r * .9); ctx.lineTo(cx - r, cy + r * .9); break;
    case 'diamond': ctx.moveTo(cx, cy - r * 1.1); ctx.lineTo(cx + r * .8, cy); ctx.lineTo(cx, cy + r * 1.1); ctx.lineTo(cx - r * .8, cy); break;
    case 'spike': for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = i % 2 ? r * .68 : r * 1.08;
      const X = cx + Math.cos(a) * rr, Y = cy + Math.sin(a) * rr; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } break;
    case 'blob': ctx.arc(cx, cy + r * .1, r * .95, Math.PI, 0); ctx.lineTo(cx + r * .95, cy + r * .85);
      ctx.quadraticCurveTo(cx, cy + r * .45, cx - r * .95, cy + r * .85); break;
    case 'anchor': ctx.moveTo(cx - r * .85, cy - r); ctx.lineTo(cx + r * .85, cy - r); ctx.lineTo(cx + r * .6, cy + r);
      ctx.lineTo(cx - r * .6, cy + r); break;
    case 'ghost': ctx.arc(cx, cy - r * .15, r * .85, Math.PI, 0); ctx.lineTo(cx + r * .85, cy + r);
      ctx.lineTo(cx + r * .4, cy + r * .65); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * .4, cy + r * .65); ctx.lineTo(cx - r * .85, cy + r); break;
    case 'idol': ctx.rect(cx - r * .72, cy - r * 1.05, r * 1.44, r * 2.05); break;
    default: ctx.arc(cx, cy, r, 0, 7);
  }
  ctx.closePath();
}

function drawUnit(ctx, state, u, t) {
  const cx = (u.px + .5) * TILE, cy = (u.py + .5) * TILE - 3;
  const active = state.active === u;
  // ground shadow + side ring: gold wardens, crimson husks
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 22, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#ffd97a' : '#ff5e7a';
  ctx.lineWidth = active ? 4.5 : 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 24, 8.5, 0, 0, 7); ctx.stroke();
  if (active) {
    ctx.strokeStyle = 'rgba(255,240,170,' + (.65 + Math.sin(t / 180) * .35) + ')';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 29 + Math.sin(t / 180) * 2.5, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff3b0'; ctx.font = '900 17px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('▼', cx, cy - 36 + Math.sin(t / 220) * 3);
  }
  drawShape(ctx, u, cx, cy, 21);
  ctx.fillStyle = u.flash > 0 ? '#ffffff' : u.color; ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#5a3d00' : '#4d0f1e'; ctx.lineWidth = 3; ctx.stroke();
  if (u.shape === 'lantern') { // Pell's lantern core
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 19);
    g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#101c26'; ctx.font = '900 19px Trebuchet MS'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(u.glyph, cx, cy + 1); ctx.textBaseline = 'alphabetic';
  // status pips
  let pip = '';
  if (u.status.mark > 0) pip += '◎';
  if (u.status.wet > 0) pip += '≋';
  if (u.status.shield > 0) pip += '⛨' + u.status.shield;
  if (pip) { ctx.font = '900 13px Trebuchet MS'; ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3.5;
    ctx.strokeText(pip, cx, cy - 25); ctx.fillText(pip, cx, cy - 25); }
  // intent: a husk that will strike shows its sword before it moves
  if (u.side === 'enemy' && u.intent && u.intent.kind === 'attack' && state.phase !== 'over') {
    ctx.font = '15px Trebuchet MS'; ctx.fillText('⚔', cx + 23, cy - 17);
  }
  // name + hp bar, readable at thumbnail size
  ctx.font = '800 12px Trebuchet MS';
  ctx.strokeStyle = 'rgba(4,18,28,.85)'; ctx.lineWidth = 3.5;
  ctx.strokeText(u.name, cx, cy + 40); ctx.fillStyle = '#fff'; ctx.fillText(u.name, cx, cy + 40);
  const w = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(4,18,28,.85)'; ctx.fillRect(cx - w / 2 - 1, cy + 43, w + 2, 8);
  ctx.fillStyle = frac > .45 ? '#37d67a' : frac > .22 ? '#f2a03d' : '#e34d4d';
  ctx.fillRect(cx - w / 2, cy + 44, w * frac, 6);
  ctx.font = '900 10.5px Trebuchet MS'; ctx.fillStyle = '#fff';
  ctx.fillText(u.hp + '', cx, cy + 50.5);
}

export function drawBoard(ctx, state, ui, t) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  drawTerrain(ctx, state, t);
  // overlays: translucent washes + bold rims, terrain stays visible beneath
  if (ui.moveTiles.length) tileOverlay(ctx, ui.moveTiles, 'rgba(40,140,255,.46)', 'rgba(170,225,255,1)');
  if (ui.rangeTiles.length) tileOverlay(ctx, ui.rangeTiles, 'rgba(255,60,60,.30)', 'rgba(255,120,120,1)');
  if (ui.aoeTiles.length) tileOverlay(ctx, ui.aoeTiles, 'rgba(170,80,255,.52)', 'rgba(235,200,255,1)');
  if (state.stormFlash) tileOverlay(ctx, state.stormFlash, 'rgba(255,240,150,.55)', '#fff3b0');
  if (ui.path.length) {
    ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 4; ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    const a = state.active;
    ctx.moveTo((a.x + .5) * TILE, (a.y + .5) * TILE);
    for (const p of ui.path) ctx.lineTo((p.x + .5) * TILE, (p.y + .5) * TILE);
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (ui.hover) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(ui.hover.x * TILE + 2, ui.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (ui.cursor) {
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3.5;
    const { x, y } = ui.cursor, p = 5, L = 15;
    for (const [sx, sy, dx, dy] of [[0,0,1,1],[1,0,-1,1],[0,1,1,-1],[1,1,-1,-1]]) {
      ctx.beginPath();
      ctx.moveTo(x * TILE + p + sx * (TILE - 2 * p), y * TILE + p + sy * (TILE - 2 * p) + dy * L);
      ctx.lineTo(x * TILE + p + sx * (TILE - 2 * p), y * TILE + p + sy * (TILE - 2 * p));
      ctx.lineTo(x * TILE + p + sx * (TILE - 2 * p) + dx * L, y * TILE + p + sy * (TILE - 2 * p));
      ctx.stroke();
    }
  }
  if (ui.previewTarget && ui.previewTarget.hp > 0) {
    const u = ui.previewTarget, cx = (u.x + .5) * TILE, cy = (u.y + .5) * TILE - 3;
    ctx.strokeStyle = '#ffdf5e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy); ctx.lineTo(cx - 26, cy); ctx.moveTo(cx + 26, cy); ctx.lineTo(cx + 38, cy);
    ctx.moveTo(cx, cy - 38); ctx.lineTo(cx, cy - 26); ctx.moveTo(cx, cy + 26); ctx.lineTo(cx, cy + 38);
    ctx.stroke();
  }
  const sorted = state.units.filter(u => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, state, u, t);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = '900 19px Trebuchet MS';
    ctx.strokeStyle = 'rgba(4,18,28,.9)'; ctx.lineWidth = 4.5;
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
