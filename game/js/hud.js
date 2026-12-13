// Emberfall Wardens — HUD: turn ribbon, damage forecast, unit card, actions, log.
import { CLASSES, statusText } from './units.js';
import { TERRAIN, COMBOS } from './config.js';

export function renderRibbon(state) {
  const el = document.getElementById('turn-ribbon');
  const order = [...state.units.filter(u => u.hp > 0)]
    .sort((a, b) => (a.side === b.side ? b.move - a.move : a.side === 'player' ? -1 : 1));
  let html = `<span class="ribbon-label">TURN ${state.turn}<br>${state.phase === 'player' ? 'YOUR MOVE' : state.phase === 'over' ? 'COMPLETE' : 'ENEMY'}</span>`;
  for (const u of order) {
    const now = state.selected === u || (state.phase === 'enemy' && state.activeFoe === u);
    html += `<span class="ribbon-chip ${u.side === 'foe' ? 'foe' : ''} ${u.acted ? 'done' : ''} ${now ? 'now' : ''}">`
      + `<span class="face" style="background:${u.color}">${u.icon}</span>${u.name}`
      + `<span class="rh">${Math.max(0, u.hp)}♥</span></span>`;
  }
  el.innerHTML = html;
}

export function renderObjective(state) {
  const el = document.getElementById('objective-banner');
  const m = state.mission;
  let extra = '';
  if (m.kind === 'defend') extra = ` · Beacon ${state.beaconHp}♥ · survive ${Math.max(0, m.turns - state.turn + 1)} more turn(s)`;
  if (m.kind === 'rout') extra = ` · Foes left ${state.units.filter(u => u.side === 'foe' && u.hp > 0).length}`;
  if (m.kind === 'boss') {
    const boss = state.units.find(u => u.boss);
    extra = boss && boss.hp > 0 ? ` · Cindermaw ${boss.hp}/${boss.maxHp}♥${boss.phase2 ? ' — ENRAGED' : ''}` : '';
  }
  el.textContent = '⚑ ' + m.objective + extra;
}

export function renderForecast(state, pair) {
  const el = document.getElementById('forecast');
  if (!pair) {
    el.innerHTML = `<h3>DAMAGE FORECAST</h3><div class="fc-idle">
      Select a warden, move on the <b>blue dots</b>, then hover a foe in
      <b>red range</b> to preview hit %, damage, crit and counter before you commit.
      <br><br>Combos: ${COMBOS.map(c => '<b>' + c.name + '</b>').join(' · ')}</div>`;
    return;
  }
  const { atk, def, fc, label } = pair;
  el.innerHTML = `<h3>DAMAGE FORECAST ${label ? '— ' + label : ''}</h3>
    <div class="fc-vs">
      <span class="fc-face" style="background:${atk.color}">${atk.icon}</span>
      <div><div class="fc-title">${atk.name}</div><div>${CLASSES[atk.cls].name} · ${atk.hp}♥</div></div>
      <span class="fc-arrow">➜</span>
      <span class="fc-face" style="background:${def.color}">${def.icon}</span>
      <div><div class="fc-title">${def.name}</div><div>${CLASSES[def.cls].name} · ${def.hp}♥</div></div>
    </div>
    <div class="fc-grid">
      <span>Hit chance <b class="${fc.hit >= 85 ? 'good' : fc.hit >= 65 ? 'gold' : 'bad'}">${fc.hit}%</b></span>
      <span>Damage <b>${fc.dmg}${fc.lethal ? ' ☠ LETHAL' : ''}</b></span>
      <span>Crit ${fc.crit}% <b class="gold">${fc.dmgMax} dmg</b></span>
      <span>Counter <b class="${fc.counter ? 'bad' : 'good'}">${fc.counter ? fc.counter + ' dmg @ ' + fc.counterHit + '%' : 'none'}</b></span>
    </div>
    ${fc.combo ? `<div class="fc-note">★ COMBO ${fc.combo}</div>` : ''}
    ${fc.notes.length ? `<div class="fc-note">${fc.notes.join(' · ')}</div>` : ''}`;
}

export function renderUnitCard(state, unit) {
  const el = document.getElementById('unit-card');
  if (!unit) {
    el.innerHTML = `<h3>UNIT</h3><div class="fc-idle">Hover or select any unit to inspect it.
      Terrain under the cursor is named in the hint bar below.</div>`;
    return;
  }
  const c = CLASSES[unit.cls];
  const terr = TERRAIN[state.mission.rows[unit.y][unit.x]];
  el.innerHTML = `<h3>${unit.side === 'foe' ? 'ENEMY' : 'WARDEN'} · ${terr.name.toUpperCase()}</h3>
    <div class="uc-head">
      <span class="uc-face" style="background:${unit.color}">${unit.icon}</span>
      <div><div class="uc-name">${unit.name}</div>
      <div class="uc-class">${c.name.toUpperCase()}${unit.boss ? ' · BOSS' : ''} — ${c.blurb}</div></div>
    </div>
    <div class="uc-hp"><div class="uc-hpfill" style="width:${Math.max(0, unit.hp / unit.maxHp * 100)}%"></div>
      <span>${Math.max(0, unit.hp)} / ${unit.maxHp} HP</span></div>
    <div class="uc-stats">
      <span>⚔ ATK ${unit.atk}</span><span>🛡 DEF ${unit.def}</span>
      <span>👣 MOVE ${unit.move}</span><span>🎯 RNG ${unit.minRange}-${unit.maxRange}</span>
      <span>◎ HIT ${unit.hit}%</span>
      ${c.ability ? `<span>${c.ability.icon} ${c.ability.name}${unit.cd > 0 ? ' (CD ' + unit.cd + ')' : ' READY'}</span>` : ''}
    </div>
    <div class="uc-status">${statusText(unit) || (unit.intent ? 'Intent: hunt ' + unit.intent.name : '')}</div>`;
}

export function renderActions(state, handlers) {
  const el = document.getElementById('actions');
  const u = state.selected;
  const mine = state.phase === 'player' && u && u.side === 'player' && !u.acted;
  const ab = u && CLASSES[u.cls].ability;
  el.innerHTML = `
    <div class="row">
      <button id="act-attack" ${mine ? '' : 'disabled'} class="${state.mode === 'attack' ? 'armed' : ''}">
        ⚔ Attack<small>range ${u ? u.minRange + '-' + u.maxRange : '—'} · key 1</small></button>
      <button id="act-ability" ${mine && ab && u.cd === 0 ? '' : 'disabled'} class="${state.mode === 'ability' ? 'armed' : ''}">
        ${ab ? ab.icon + ' ' + ab.name : 'Ability'}<small>${ab ? (u.cd > 0 ? 'cooldown ' + u.cd + ' turn(s)' : ab.text) : ''}</small></button>
    </div>
    <div class="row">
      <button id="act-wait" ${mine ? '' : 'disabled'}>⏳ Wait<small>end this unit</small></button>
      <button id="act-undo" ${state.undoSnap && state.phase === 'player' ? '' : 'disabled'}>↩ Undo move<small>key U</small></button>
      <button id="btn-end" ${state.phase === 'player' ? '' : 'disabled'}>END TURN ➜<small>key E</small></button>
    </div>`;
  const bind = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn; };
  bind('act-attack', handlers.attack);
  bind('act-ability', handlers.ability);
  bind('act-wait', handlers.wait);
  bind('act-undo', handlers.undo);
  bind('btn-end', handlers.endTurn);
}

export function renderLog(state) {
  const el = document.getElementById('log');
  el.innerHTML = '<h3>BATTLE LOG</h3>' + state.log.slice(-7)
    .map(l => `<div class="lg-${l.kind}">${l.text}</div>`).join('');
}

export function renderHint(state, text) {
  document.getElementById('hintbar').innerHTML = text;
}
