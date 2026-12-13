// hud.js — turn-order ribbon, unit card, damage preview, intents, battle log
import { statusTags, turnOrder } from './units.js';
import { terrainAt } from './map.js';

const $ = id => document.getElementById(id);

export function renderRibbon(state) {
  const order = state.order.length ? state.order : turnOrder(state.units);
  $('turn-ribbon').innerHTML = order.map(u => {
    const cls = ['ribbon-chip', u.side === 'enemy' ? 'enemy' : '',
      state.active === u ? 'active' : '', u.acted && state.active !== u ? 'done' : '',
      u.hp <= 0 ? 'dead' : ''].join(' ');
    return '<span class="' + cls + '"><span class="dot" style="background:' + u.color + '">' +
      u.glyph + '</span>' + u.name + '</span>';
  }).join('');
  $('round-label').textContent = 'Round ' + state.round + ' · ' + state.map.name.split('·')[0].trim() +
    ' · Husks: ' + state.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  $('objective').textContent = state.map.goal;
}

export function renderUnitCard(state, u) {
  if (!u) { $('unit-card').innerHTML = '<h2>No unit</h2>'; return; }
  const terr = terrainAt(state.map, u.x, u.y);
  const frac = Math.max(0, u.hp / u.maxHp * 100);
  const tags = statusTags(u).map(([c, s]) => '<span class="status-tag ' + c + '">' + s + '</span>').join('');
  $('unit-card').innerHTML =
    '<h2><span style="color:' + u.color + '">' + u.glyph + '</span> ' + u.name +
    ' <span class="cls">' + u.label + (u.side === 'enemy' ? ' · husk' : ' · warden') + '</span></h2>' +
    '<div class="hpbar' + (frac < 35 ? ' low' : '') + '"><i style="width:' + frac + '%"></i></div>' +
    '<div class="statline"><b>' + Math.max(0, u.hp) + '/' + u.maxHp + ' HP</b> · Move <b>' + u.move +
    '</b> · Range <b>' + (u.rMin === u.rMax ? u.rMax : u.rMin + '–' + u.rMax) + '</b> · Atk <b>' + u.atk +
    '</b> · Def <b>' + u.def + '</b> · Spd <b>' + u.spd + '</b></div>' +
    '<div class="statline">Standing on <b>' + terr.name + '</b>' +
    (terr.high ? ' (+15 hit, +2 dmg)' : terr.cover ? ' (−25 hit taken)' : terr.beacon ? ' (+6 shield/round)' : '') +
    (u.side === 'hero' ? ' · ✦ ' + u.abilityName + (u.cd > 0 ? ' (ready in ' + u.cd + ')' : ' <b>ready</b>') : '') + '</div>' +
    (tags ? '<div style="margin-top:4px">' + tags + '</div>' : '') +
    '<div class="statline" style="color:#8fb6c6">' + u.blurb + '</div>';
}

export function renderPreview(state, attacker, defender, f) {
  const el = $('preview-card');
  if (!attacker || !defender || !f) {
    el.innerHTML = '<h3>DAMAGE PREVIEW</h3><div class="why">Hover a husk in range — or click ' +
      '<b>⚔ Attack</b> and pick a target — to see hit chance, damage, crit and counter before you commit.</div>';
    return;
  }
  el.innerHTML = '<h3>DAMAGE PREVIEW — ' + attacker.name + ' → ' + defender.name + '</h3>' +
    '<div class="big">' + f.hit + '% to hit · <span style="color:#ffd97a">' + f.dmg + ' dmg</span>' +
    ' <span style="font-size:14px">(crit ' + f.crit + ' @ ' + f.critChance + '%)</span>' +
    (f.lethal ? ' <span class="lethal">LETHAL</span>' : '') + '</div>' +
    '<div class="why">' + (f.reasons.length ? f.reasons.join(' · ') + '<br>' : 'Clean shot, no terrain modifiers.<br>') +
    (f.counter ? 'Counter if it survives: <b>' + f.counter.dmg + ' dmg at ' + f.counter.hit + '%</b>.'
               : 'No counter — it cannot reach back.') + '</div>';
}

export function renderIntents(state) {
  const foes = state.units.filter(u => u.side === 'enemy' && u.hp > 0 && u.intent);
  $('intent-card').innerHTML = '<h3>⚔ HUSK INTENTS — telegraphed, plan around them</h3>' +
    (foes.length ? foes.map(u => '<div>' + u.intent.label + '</div>').join('')
                 : '<div>The reef is quiet…</div>');
}

export function pushLog(html, cls = '') {
  const log = $('log');
  const li = document.createElement('li');
  li.innerHTML = html; if (cls) li.className = cls;
  log.prepend(li);
  while (log.children.length > 5) log.lastChild.remove();
}

export function banner(text, ms = 1100) {
  const el = $('phase-banner');
  el.textContent = text; el.classList.add('show');
  clearTimeout(banner._t);
  banner._t = setTimeout(() => el.classList.remove('show'), ms);
}

export function renderActions(state, ui) {
  const u = state.active;
  const mine = u && u.side === 'hero' && state.phase === 'player' && !state.busy;
  $('btn-attack').disabled = !mine || u.acted;
  $('btn-ability').disabled = !mine || u.acted || u.cd > 0;
  $('btn-ability').innerHTML = '✦ ' + (u && u.side === 'hero' ? u.abilityName : 'Ability') +
    (u && u.cd > 0 ? ' (' + u.cd + ')' : '') + ' <kbd>2</kbd>';
  $('btn-wait').disabled = !mine;
  $('btn-attack').classList.toggle('armed', ui.mode === 'attack');
  $('btn-ability').classList.toggle('armed', ui.mode === 'ability');
}
