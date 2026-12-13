// Emberfall Wardens — campaign select, help sheet and victory/defeat screens.
import { MISSIONS } from './maps.js';
import { COMBOS } from './config.js';

const overlay = () => document.getElementById('overlay');

export function showCampaign(onPick) {
  const el = overlay();
  el.classList.remove('hidden');
  el.innerHTML = `<div class="sheet">
    <h1>EMBERFALL <span>WARDENS</span></h1>
    <div class="sub">Ash storms are eating the sky-islands. Lead five wardens —
      blade, archer, pyromancer, warden and skirmisher — through three battles
      where <b>positioning and combos</b> beat raw numbers. Every foe telegraphs
      its intent; every strike shows its forecast first.</div>
    <div class="mission-row">
      ${MISSIONS.map(m => `<button class="mission-card" data-mission="${m.id}">
        <div class="mnum">MISSION ${m.id} OF 3</div>
        <h2>${m.title}</h2><p>${m.blurb}</p>
        <div class="mobj">⚑ ${m.objective}</div>
        <div class="mdiff">${m.diff}</div>
      </button>`).join('')}
    </div>
    <div class="sub" style="margin-top:18px">Combos: ${COMBOS.map(c => '<b>' + c.name + '</b>').join(' · ')}
      &nbsp;|&nbsp; Mouse or keyboard (arrows + Enter, Tab cycles wardens, E ends turn)</div>
  </div>`;
  el.querySelectorAll('[data-mission]').forEach(b => {
    b.onclick = () => { hideOverlay(); onPick(+b.dataset.mission); };
  });
}

export function showHelp(onClose) {
  const el = overlay();
  el.classList.remove('hidden');
  el.innerHTML = `<div class="sheet">
    <h1 style="font-size:42px">HOW TO <span>PLAY</span></h1>
    <div class="help-grid">
      <div><b>1. Select</b> a warden (click or Tab). Blue dots = move range; terrain costs differ — forest and crags cost 2.</div>
      <div><b>2. Move</b>, then Attack (1) or use the class Ability (2). Hover a foe to read the damage forecast before committing.</div>
      <div><b>3. Terrain:</b> 🌲 forest cover -15% hit +2 DEF · ⛰ high ground +15% hit · 🔥 lava burns 4 · 💧 spring heals 5 · 🪵 bridge chokepoint.</div>
      <div><b>4. Intents:</b> red dashed arrows show who each foe hunts next. Bait them into lava, cover and counters.</div>
      ${COMBOS.map(c => `<div><b>${c.name}:</b> ${c.text}</div>`).join('')}
      <div><b>Keys:</b> arrows move cursor · Enter select/confirm · Esc cancel · U undo move · E end turn · M mute · C campaign.</div>
    </div>
    <button class="big-btn" id="help-close">Back to battle</button>
  </div>`;
  document.getElementById('help-close').onclick = () => { hideOverlay(); onClose && onClose(); };
}

export function gradeFor(state, won) {
  if (!won) return '—';
  const lost = state.stats.unitsLost;
  const par = state.mission.par || 7;
  if (lost === 0 && state.turn <= par) return 'S';
  if (lost <= 1 && state.turn <= par + 3) return 'A';
  if (lost <= 2) return 'B';
  return 'C';
}

export function showEnd(state, won, onNext, onRetry, onCampaign) {
  const el = overlay();
  const grade = gradeFor(state, won);
  el.classList.remove('hidden');
  el.innerHTML = `<div class="sheet">
    <h1>${won ? 'VICTORY' : 'THE ASH <span>TAKES ALL</span>'}</h1>
    <div class="sub">${won
      ? state.mission.title + ' is safe — the sky-ships can see the beacon again.'
      : 'Your wardens fall, but the storm remembers. Reposition, combo harder, retry.'}</div>
    ${won ? `<div class="grade-big">${grade}</div>` : ''}
    <div class="stat-row">
      <div class="stat-box"><div class="sv">${state.turn}</div><div class="sk">TURNS</div></div>
      <div class="stat-box"><div class="sv">${state.stats.kills}</div><div class="sk">FOES FELLED</div></div>
      <div class="stat-box"><div class="sv">${state.stats.unitsLost}</div><div class="sk">WARDENS LOST</div></div>
      <div class="stat-box"><div class="sv">${state.stats.combos}</div><div class="sk">COMBOS LANDED</div></div>
      <div class="stat-box"><div class="sv">${state.stats.crits}</div><div class="sk">CRITICALS</div></div>
    </div>
    <div style="display:flex;gap:12px;justify-content:center">
      ${won && state.mission.id < 3 ? '<button class="big-btn" id="end-next">Next mission ➜</button>' : ''}
      <button class="big-btn" id="end-retry">Replay mission</button>
      <button class="big-btn" id="end-campaign">Campaign map</button>
    </div>
  </div>`;
  const next = document.getElementById('end-next');
  if (next) next.onclick = () => { hideOverlay(); onNext(); };
  document.getElementById('end-retry').onclick = () => { hideOverlay(); onRetry(); };
  document.getElementById('end-campaign').onclick = () => onCampaign();
}

export function hideOverlay() {
  overlay().classList.add('hidden');
  overlay().innerHTML = '';
}
