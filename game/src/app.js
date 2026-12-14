// SLUICEBOUND app: screens, side panel, mouse + keyboard input,
// forecast readout, tutorial/campaign overlays, tiny WebAudio bleeps.
import { CHAPTERS, HERO_CLASSES, ENEMY_KINDS, TUTORIAL } from './data-maps.js';
import {
  newGame, selected, heroes, foes, unitAt, reachableTiles, abilityTargets,
  forecastAttack, moveHero, useAbility, undoMove, endPlayerTurn, dist, log, planIntents,
} from './engine-tactics.js';
import { drawBoard, tileFromEvent } from './render-board.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = newGame(0);
let screen = shot ? 'play' : 'title';
let audio = null;

function beep(freq, dur) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = freq; osc.type = 'triangle';
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (dur || 0.12));
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + (dur || 0.12));
  } catch (e) { /* sound is optional */ }
}

function el(id) { return document.getElementById(id); }

function renderPanel() {
  const ch = CHAPTERS[state.chapter];
  el('chapterbox').innerHTML =
    '<h2>' + ch.name + '</h2><p>' + ch.goal + '</p>' +
    '<div class="chips">' + CHAPTERS.map((c, i) =>
      '<button data-ch="' + i + '" class="' + (i === state.chapter ? '' : 'ghost') + '">' + (i + 1) + '</button>').join('') +
    '<button data-help="1" class="ghost">? How to play</button></div>';
  el('clockbox').innerHTML =
    'ROUND <b>' + state.round + '</b> · ' + (state.phase === 'player' ? 'YOUR MOVE' : 'ENEMY') +
    '<br><span class="tide">🌊 Tide rises in ' + state.tideIn + '</span> · gates ' +
    (state.gatesOpen ? 'OPEN' : 'shut') + '<br>Foes left <b>' + foes(state).length + '</b> · sunk ' + state.kills;
  const order = [...heroes(state), ...foes(state)];
  el('turnstrip').innerHTML = order.map((u) =>
    '<div class="turnchip ' + (u.side === 'foe' ? 'foe' : '') +
    (selected(state) && selected(state).id === u.id ? ' active' : '') +
    (u.side === 'hero' && u.acted ? ' spent' : '') +
    '" style="background:' + u.color + '" title="' + u.name + '">' + u.glyph +
    '<small>' + u.hp + '</small></div>').join('');

  const sel = selected(state);
  if (sel) {
    const base = sel.side === 'hero' ? HERO_CLASSES[sel.kind] : ENEMY_KINDS[sel.kind];
    el('selectedbox').innerHTML =
      '<h3 style="color:' + sel.color + '">' + sel.glyph + ' ' + (base.title || sel.name) + '</h3>' +
      '<div class="stats">HP ' + sel.hp + '/' + sel.maxHp + (sel.shield ? ' · ⛨ ' + sel.shield : '') +
      ' · move ' + sel.move + (sel.wet ? ' · 💧 WET (chains, slides)' : '') +
      (sel.moved ? ' · moved' : '') + (sel.acted ? ' · acted' : '') + '</div>' +
      '<p>' + base.blurb + '</p>' +
      '<div class="combo">COMBO ' + [0, 1, 2, 3, 4, 5].map((i) =>
        '<i class="' + (i < state.combo ? 'on' : '') + '"></i>').join('') +
      (state.surges ? ' SURGES ×' + state.surges : '') + '</div>';
  }
  const box = el('abilities');
  if (sel && sel.side === 'hero' && !sel.acted && !state.over) {
    box.innerHTML = HERO_CLASSES[sel.kind].abilities.map((a, i) =>
      '<button class="ability ' + (state.ability && state.ability.id === a.id ? 'armed' : '') +
      '" data-ability="' + i + '"><b>' + (i + 1) + ' · ' + a.icon + ' ' + a.name + '</b><small>' + a.desc + '</small></button>').join('');
  } else {
    box.innerHTML = '<p style="font-size:14.5px;color:#bfe3f2">' +
      (state.over === 'win' ? 'Chapter clear! Pick the next chapter above.' :
       state.over === 'lose' ? 'The crew is down. Restart the chapter.' :
       'Select a hero who has not acted (Tab cycles). Blue tiles = move, gold = ability target, red badge = enemy intent.') + '</p>';
  }
  el('actions').innerHTML =
    '<button id="undo" class="ghost" ' + (state.undoStack.length ? '' : 'disabled') + '>↩ Undo move (U)</button>' +
    '<button id="restart" class="ghost">Restart</button>' +
    '<button id="endturn">END TURN ▶ (E)</button>';
  el('logbox').innerHTML = state.log.map((line) => '<div>' + line + '</div>').join('');
  renderForecast();
  bindPanelButtons();
}

function renderForecast() {
  const box = el('forecast');
  const sel = selected(state);
  const hoverUnit = state.hover ? unitAt(state, state.hover.x, state.hover.y) : null;
  if (state.ability && sel && hoverUnit && hoverUnit.side === 'foe' && state.ability.dmg) {
    const fc = forecastAttack(state, sel, state.ability, hoverUnit);
    box.innerHTML = '<b>FORECAST — ' + state.ability.name + ' → ' + hoverUnit.name + '</b><br>' +
      'Damage <b>' + fc.total + '</b> vs HP ' + hoverUnit.hp +
      (fc.kills ? ' <span class="kill">☠ KILL — it sinks!</span>' : '') + '<br>' +
      (fc.lines.length ? fc.lines.join(' · ') : 'clean hit, no bonus') +
      (fc.push ? '<br>Shoved to the white » marker' + (fc.push.hazard ? ' — <span class="warn">' + fc.push.hazardName + '</span>' : '') : '');
    return;
  }
  if (hoverUnit && hoverUnit.side === 'foe' && hoverUnit.intent) {
    box.innerHTML = '<b>INTENT — ' + hoverUnit.name + '</b><br>Next enemy turn: <span class="warn">' +
      hoverUnit.intent.label + '</span> on the red-marked hero. Move them, blind it, or shove it away.';
    return;
  }
  if (state.ability) {
    box.innerHTML = '<b>' + state.ability.name + ' armed.</b><br>Click a gold target. Hover a foe for the full damage forecast.';
    return;
  }
  box.innerHTML = '<b>Forecast</b><br>Arm an ability, then hover a foe: damage, push landing, hazards, chains and kills — before you commit.';
}

function bindPanelButtons() {
  document.querySelectorAll('[data-ch]').forEach((b) => b.onclick = () => startChapter(Number(b.dataset.ch)));
  document.querySelectorAll('[data-help]').forEach((b) => b.onclick = () => showOverlay('help'));
  document.querySelectorAll('[data-ability]').forEach((b) => b.onclick = () => armAbility(Number(b.dataset.ability)));
  const undo = el('undo'); if (undo) undo.onclick = () => { if (undoMove(state)) beep(330); renderPanel(); };
  const restart = el('restart'); if (restart) restart.onclick = () => startChapter(state.chapter);
  const end = el('endturn'); if (end) end.onclick = doEndTurn;
}

function showBanner(text) {
  const banner = el('banner');
  banner.textContent = text;
  banner.classList.remove('hidden');
  setTimeout(() => banner.classList.add('hidden'), 2600);
}

function showOverlay(kind) {
  const overlay = el('overlay');
  screen = kind;
  if (kind === 'play') { overlay.classList.add('hidden'); return; }
  overlay.classList.remove('hidden');
  const rules = TUTORIAL.map(([h, p]) => '<div class="rule"><b>' + h + '</b>' + p + '</div>').join('');
  if (kind === 'title' || kind === 'help') {
    overlay.innerHTML = '<div class="card"><h2>SLUICE<span>BOUND</span></h2>' +
      '<p>The drowned hold the dam. You hold the <b>gates</b>. Read every enemy intent, shove knights into deep water and steam vents, flood the row, then chain lightning through everyone you made wet.</p>' +
      '<div class="rules">' + rules + '</div>' +
      '<div class="chapters">' + CHAPTERS.map((c, i) => '<button data-start="' + i + '">' + c.name + '</button>').join('') + '</div>' +
      '<button data-start="0" style="font-size:19px;padding:13px 30px">▶ Open the floodgates</button></div>';
  } else if (kind === 'win') {
    overlay.innerHTML = '<div class="card"><h2>CHAPTER <span>CLEAR!</span></h2>' +
      '<p>Routed in ' + state.round + ' rounds · ' + state.kills + ' sunk · ' + state.surges + ' surge(s). The water settles — for now.</p>' +
      (state.chapter < CHAPTERS.length - 1
        ? '<button data-start="' + (state.chapter + 1) + '" style="font-size:19px;padding:13px 30px">Next: ' + CHAPTERS[state.chapter + 1].name + ' ▶</button>'
        : '<p><b>THE GATE REVENANT IS SUNK. The dam, the town and the ninth bell are yours.</b></p><button data-start="0">Play the campaign again</button>') +
      ' <button data-close="1" class="ghost">Admire the board</button></div>';
  } else if (kind === 'lose') {
    overlay.innerHTML = '<div class="card"><h2>THE TIDE <span>WINS</span></h2>' +
      '<p>Your crew went under in round ' + state.round + '. Read the red intents, use the gates earlier, and never end a turn on a marked tile.</p>' +
      '<button data-start="' + state.chapter + '" style="font-size:19px;padding:13px 30px">Retry ' + CHAPTERS[state.chapter].name + '</button></div>';
  }
  overlay.querySelectorAll('[data-start]').forEach((b) => b.onclick = () => startChapter(Number(b.dataset.start)));
  overlay.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => showOverlay('play'));
}

function startChapter(index) {
  state = newGame(index);
  showOverlay('play');
  showBanner(CHAPTERS[index].name);
  beep(520, 0.15);
  renderPanel();
}

function armAbility(index) {
  const sel = selected(state);
  if (!sel || sel.side !== 'hero' || sel.acted) return;
  const ability = HERO_CLASSES[sel.kind].abilities[index];
  state.ability = state.ability && state.ability.id === ability.id ? null : ability;
  beep(state.ability ? 660 : 440);
  renderPanel();
}

function doEndTurn() {
  if (state.over || screen !== 'play') return;
  beep(220, 0.2);
  endPlayerTurn(state);
  if (state.over === 'win') { showBanner('CHAPTER CLEAR!'); setTimeout(() => showOverlay('win'), 900); }
  else if (state.over === 'lose') setTimeout(() => showOverlay('lose'), 900);
  else showBanner('Round ' + state.round + ' — tide in ' + state.tideIn);
  renderPanel();
}

function clickTile(x, y) {
  if (screen !== 'play' || state.over || state.phase !== 'player') return;
  state.cursor = { x, y };
  const sel = selected(state);
  const clicked = unitAt(state, x, y);
  if (state.ability && sel) {
    const targets = abilityTargets(state, sel, state.ability);
    if (targets.some((t) => t.x === x && t.y === y)) {
      useAbility(state, sel, state.ability, x, y);
      beep(880, 0.16);
      const next = heroes(state).find((h) => !h.acted);
      if (next) state.selectedId = next.id;
      if (state.over === 'win') setTimeout(() => showOverlay('win'), 900);
      renderPanel();
      return;
    }
    state.ability = null;
  }
  if (clicked && clicked.side === 'hero') {
    state.selectedId = clicked.id;
    beep(560);
  } else if (sel && sel.side === 'hero' && !sel.moved && !sel.acted &&
             reachableTiles(state, sel).has(x + ',' + y)) {
    moveHero(state, sel, x, y);
    beep(470);
    log(state, sel.name + ' moves. Now pick an ability — or undo (U).');
  } else if (clicked) {
    state.selectedId = clicked.id;
  }
  renderPanel();
}

canvas.addEventListener('click', (event) => {
  const t = tileFromEvent(canvas, event);
  clickTile(t.x, t.y);
});
canvas.addEventListener('mousemove', (event) => {
  state.hover = tileFromEvent(canvas, event);
  renderForecast();
});

document.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (screen !== 'play') {
    if (k === 'enter' || k === ' ') startChapter(state.chapter);
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    state.cursor.x = Math.max(0, Math.min(8, state.cursor.x + moves[k][0]));
    state.cursor.y = Math.max(0, Math.min(6, state.cursor.y + moves[k][1]));
    state.hover = { ...state.cursor };
    renderForecast();
    event.preventDefault();
  } else if (k === 'enter') clickTile(state.cursor.x, state.cursor.y);
  else if (k === 'tab') {
    event.preventDefault();
    const ready = heroes(state).filter((h) => !h.acted);
    if (ready.length) {
      const idx = ready.findIndex((h) => h.id === state.selectedId);
      const next = ready[(idx + 1) % ready.length];
      state.selectedId = next.id;
      state.cursor = { x: next.x, y: next.y };
      state.ability = null;
      renderPanel();
    }
  }
  else if (k === '1') armAbility(0);
  else if (k === '2') armAbility(1);
  else if (k === 'u') { if (undoMove(state)) beep(330); renderPanel(); }
  else if (k === 'e') doEndTurn();
  else if (k === 'h') showOverlay('help');
  else if (k === 'escape') { state.ability = null; renderPanel(); }
});

// ---- Screenshot staging: real game states, arranged for the camera.
function stageShot(name) {
  if (name === 'cover') {
    state = newGame(3); // Cracked Dam: 5 heroes, brutes, archers, hounds
    state.round = 3; state.combo = 4; state.tideIn = 1;
    const warden = heroes(state)[0];
    warden.x = 4; warden.y = 3; warden.linked = true;
    heroes(state)[1].x = 3; heroes(state)[1].y = 2; heroes(state)[1].linked = true;
    heroes(state)[2].x = 3; heroes(state)[2].y = 4;
    heroes(state)[4].x = 2; heroes(state)[4].y = 1;
    const brute = foes(state)[0]; brute.x = 5; brute.y = 3; brute.hp = 11; brute.wet = true;
    foes(state)[3].x = 6; foes(state)[3].y = 1; foes(state)[3].wet = true;
    state.selectedId = warden.id;
    state.ability = HERO_CLASSES.warden.abilities[0];
    state.hover = { x: 5, y: 3 };
    state.cursor = { x: 5, y: 3 };
    log(state, 'FORECAST: Tide Slam shoves the Brute onto cracked dam — tide floods it next round!');
  } else if (name === 'intents') {
    state = newGame(4); // Eelwater: everything wet, chain lightning armed
    state.round = 2; state.combo = 5; state.gatesOpen = true;
    const storm = heroes(state)[0];
    storm.x = 4; storm.y = 3; storm.linked = true;
    heroes(state)[1].x = 3; heroes(state)[1].y = 3; heroes(state)[1].linked = true;
    heroes(state)[2].x = 4; heroes(state)[2].y = 5;
    foes(state)[0].x = 6; foes(state)[0].y = 3; foes(state)[0].wet = true;
    foes(state)[1].x = 6; foes(state)[1].y = 2; foes(state)[1].wet = true;
    foes(state)[2].x = 7; foes(state)[2].y = 3; foes(state)[2].wet = true;
    foes(state)[3].x = 6; foes(state)[3].y = 4; foes(state)[3].wet = true;
    state.selectedId = storm.id;
    state.ability = HERO_CLASSES.storm.abilities[0];
    state.hover = { x: 6, y: 3 };
    state.cursor = { x: 6, y: 3 };
    log(state, 'Gates OPEN: four wet foes touching — Chain Lightning hits them ALL.');
  } else if (name === 'boss') {
    state = newGame(6);
    state.round = 4; state.combo = 3; state.tideIn = 1; state.gatesOpen = true;
    const boss = foes(state)[0]; boss.hp = 19; boss.wet = true;
    heroes(state)[0].x = 4; heroes(state)[0].y = 3; heroes(state)[0].linked = true;
    heroes(state)[3].x = 5; heroes(state)[3].y = 2; heroes(state)[3].linked = true;
    heroes(state)[2].x = 3; heroes(state)[2].y = 5;
    heroes(state)[5].x = 4; heroes(state)[5].y = 5;
    state.mines.push({ x: 6, y: 4, spent: false });
    state.selectedId = heroes(state)[3].id;
    state.ability = HERO_CLASSES.blade.abilities[1];
    state.hover = { x: 7, y: 3 };
    state.cursor = { x: 7, y: 3 };
    log(state, 'BOSS: swap the Gate Revenant onto your mine, then open the flood.');
  } else if (name === 'campaign') {
    state = newGame(1);
    state.round = 2; state.combo = 2;
    const wright = heroes(state)[1];
    wright.x = 4; wright.y = 3;
    foes(state)[0].x = 5; foes(state)[0].y = 3; foes(state)[0].hp = 9;
    state.selectedId = wright.id;
    state.ability = HERO_CLASSES.wright.abilities[0];
    state.hover = { x: 5, y: 3 };
    state.cursor = { x: 5, y: 3 };
    log(state, 'Steamworks: wrench the Brute onto the vent — steam bursts on even rounds.');
    showOverlay('help'); // campaign + tutorial card over the live board
  }
  planIntents(state); // re-plan intents against staged positions
  renderPanel();
}

if (shot) stageShot(shot);
else showOverlay('title');
renderPanel();

function frame(t) {
  drawBoard(ctx, state, t || 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
