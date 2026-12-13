// Emberfall Wardens — game orchestration: turns, actions, abilities, enemy
// phase, boss phase change, win/lose. Modules: config/maps/units (data),
// combat (ranges+forecast), ai (intents), render/hud/campaign (view),
// input (keyboard), audio (procedural WebAudio).
import { TERRAIN, TUNING, key, dist } from './config.js';
import { MISSIONS } from './maps.js';
import { CLASSES, makeUnit } from './units.js';
import { moveRange, pathTo, strikeTiles, unitAt, forecast, resolveStrike } from './combat.js';
import { refreshIntents, planMove, freeTileNear } from './ai.js';
import { buildBoard, renderBoard, floatText, shakeBoard, banner, comboBanner } from './render.js';
import { renderRibbon, renderObjective, renderForecast, renderUnitCard, renderActions, renderLog, renderHint } from './hud.js';
import { showCampaign, showHelp, showEnd, hideOverlay } from './campaign.js';
import { attachKeyboard } from './input.js';
import { sfx, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
let seed = +(params.get('seed') || 7);
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const game = {
  state: null,
  speed: 1,

  startMission(id) {
    const mission = MISSIONS.find(m => m.id === id) || MISSIONS[0];
    const units = [
      ...mission.players.map(([cls, name, x, y]) => makeUnit(cls, name, x, y, 'player')),
      ...mission.foes.map(([cls, name, x, y]) => makeUnit(cls, name, x, y, 'foe')),
    ];
    this.state = {
      mission, units, turn: 1, phase: 'player', selected: null, activeFoe: null,
      mode: 'idle', cursor: { x: 1, y: 4 }, hoverUnit: null, forecastPair: null,
      log: [], beaconHp: 24, undoSnap: null,
      stats: { kills: 0, unitsLost: 0, combos: 0, crits: 0 },
    };
    buildBoard(this.state, (x, y, hover) => hover ? this.hover(x, y) : this.click(x, y));
    refreshIntents(this.state);
    this.log(`Mission ${mission.id}: ${mission.title} — ${mission.objective}`, 'gold');
    this.log('Red arrows = enemy intent. Hover a foe in range for the forecast.', '');
    this.log('Combos win fights: oil→ignite, mark→execute, shove→lava, shield→counter.', 'gold');
    banner('MISSION ' + mission.id + ' — YOUR TURN', 1000);
    sfx.turn();
    this.refresh();
  },

  log(text, kind = '') {
    this.state.log.push({ text, kind });
    if (this.state.log.length > 40) this.state.log.shift();
  },

  view() {
    const s = this.state;
    const v = { moveTiles: new Set(), atkTiles: new Set(), aoeTiles: new Set(),
      healTiles: new Set(), pathTiles: new Set(), targetIds: new Set() };
    const u = s.selected;
    if (s.phase === 'player' && u && u.side === 'player' && !u.acted) {
      if (!u.moved) for (const k of moveRange(s, u).cost.keys()) v.moveTiles.add(k);
      if (s.mode === 'attack') {
        for (const t of strikeTiles(u)) v.atkTiles.add(key(t.x, t.y));
        for (const f of s.units.filter(f => f.side === 'foe' && f.hp > 0
          && dist(u, f) >= u.minRange && dist(u, f) <= u.maxRange)) v.targetIds.add(f.id);
      }
      if (s.mode === 'ability') {
        const ab = CLASSES[u.cls].ability;
        for (const f of s.units.filter(f => f.hp > 0 && dist(u, f) <= ab.range
          && (ab.ally ? f.side === 'player' : f.side === 'foe'))) {
          v.targetIds.add(f.id);
          (ab.ally ? v.healTiles : v.atkTiles).add(key(f.x, f.y));
        }
        if (ab.id === 'nova') {
          const c = s.cursor;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
            v.aoeTiles.add(key(c.x + dx, c.y + dy));
        }
      }
      if (!u.moved && v.moveTiles.has(key(s.cursor.x, s.cursor.y))) {
        const range = moveRange(s, u);
        for (const p of pathTo(range, u, s.cursor.x, s.cursor.y)) v.pathTiles.add(key(p.x, p.y));
      }
    }
    return v;
  },

  refresh() {
    const s = this.state;
    if (!s) return;
    renderBoard(s, this.view());
    renderRibbon(s);
    renderObjective(s);
    renderForecast(s, s.forecastPair);
    renderUnitCard(s, s.hoverUnit || s.selected);
    renderActions(s, {
      attack: () => this.armAttack(), ability: () => this.armAbility(),
      wait: () => this.waitUnit(), undo: () => this.undo(), endTurn: () => this.endTurn(),
    });
    renderLog(s);
    const terr = TERRAIN[s.mission.rows[s.cursor.y][s.cursor.x]];
    const sel = s.selected;
    renderHint(s, `<span><b>${terr.name}</b> — ${terr.note}</span>`
      + `<span>${sel && sel.side === 'player' && !sel.acted
        ? 'Blue dots move · <b>1</b> attack · <b>2</b> ability · <b>U</b> undo · <b>E</b> end turn'
        : 'Click a warden · <b>Tab</b> cycle · arrows+Enter work too · <b>H</b> help'}</span>`);
  },

  hover(x, y) {
    const s = this.state;
    if (!s || s.phase === 'over') return;
    s.cursor = { x, y };
    s.hoverUnit = unitAt(s, x, y);
    const u = s.selected;
    s.forecastPair = null;
    if (u && u.side === 'player' && !u.acted && s.hoverUnit && s.hoverUnit.side === 'foe') {
      const d = dist(u, s.hoverUnit);
      if (s.mode === 'attack' && d >= u.minRange && d <= u.maxRange)
        s.forecastPair = { atk: u, def: s.hoverUnit, fc: forecast(s, u, s.hoverUnit) };
      else if (s.mode === 'ability' && u.cls === 'pyro' && d <= 3)
        s.forecastPair = { atk: u, def: s.hoverUnit, label: 'CINDER NOVA (3x3)',
          fc: forecast(s, u, s.hoverUnit, { fire: true }) };
      else if (d <= u.maxRange + u.move)
        s.forecastPair = { atk: u, def: s.hoverUnit, label: 'IF IN RANGE',
          fc: forecast(s, u, s.hoverUnit) };
    }
    this.refresh();
  },

  click(x, y) {
    const s = this.state;
    if (!s || s.phase !== 'player') return;
    s.cursor = { x, y };
    const clicked = unitAt(s, x, y);
    const u = s.selected;
    // Confirm an attack / ability on a target.
    if (u && u.side === 'player' && !u.acted && clicked) {
      if (s.mode === 'attack' && clicked.side === 'foe'
        && dist(u, clicked) >= u.minRange && dist(u, clicked) <= u.maxRange)
        return this.doAttack(u, clicked);
      if (s.mode === 'ability') return this.doAbility(u, clicked, x, y);
    }
    if (u && s.mode === 'ability' && u.cls === 'pyro' && dist(u, { x, y }) <= 3)
      return this.doAbility(u, clicked, x, y);
    // Move the selected warden.
    if (u && u.side === 'player' && !u.acted && !u.moved && !clicked) {
      const range = moveRange(s, u);
      if (range.cost.has(key(x, y)) && (x !== u.x || y !== u.y)) return this.doMove(u, x, y);
    }
    // Select a unit (warden to command, foe to inspect).
    if (clicked) {
      s.selected = clicked;
      s.mode = clicked.side === 'player' && !clicked.acted ? 'move' : 'idle';
      s.forecastPair = null;
      sfx.select();
      this.refresh();
      return;
    }
    this.refresh();
  },

  doMove(u, x, y) {
    const s = this.state;
    s.undoSnap = { unit: u, x: u.x, y: u.y };
    u.x = x; u.y = y; u.moved = true;
    s.mode = 'attack';
    sfx.move();
    const terr = s.mission.rows[y][x];
    this.log(`${u.name} moves to ${TERRAIN[terr].name}.`, '');
    if (terr === 'L') this.log('⚠ Lava! ' + u.name + ' will burn 4 at turn end — undo (U) if unintended.', 'bad');
    refreshIntents(s);
    this.refresh();
  },

  undo() {
    const s = this.state;
    if (!s.undoSnap || s.phase !== 'player') return;
    const { unit, x, y } = s.undoSnap;
    unit.x = x; unit.y = y; unit.moved = false;
    s.undoSnap = null;
    s.selected = unit;
    s.mode = 'move';
    this.log(unit.name + ' undoes the move.', '');
    refreshIntents(s);
    this.refresh();
  },

  armAttack() {
    const s = this.state, u = s.selected;
    if (!u || u.side !== 'player' || u.acted || s.phase !== 'player') return;
    s.mode = 'attack';
    sfx.select();
    this.refresh();
  },

  armAbility() {
    const s = this.state, u = s.selected;
    if (!u || u.side !== 'player' || u.acted || u.cd > 0 || s.phase !== 'player') return;
    if (u.cls === 'blade') return this.doAbility(u, null, u.x, u.y); // whirlwind is instant
    s.mode = 'ability';
    sfx.select();
    this.refresh();
  },

  waitUnit() {
    const u = this.state.selected;
    if (!u || u.side !== 'player' || u.acted) return;
    u.acted = true;
    this.state.undoSnap = null;
    this.log(u.name + ' waits, watching the ash.', '');
    this.afterAction();
  },

  cancel() {
    const s = this.state;
    s.mode = s.selected && !s.selected.acted ? 'move' : 'idle';
    s.forecastPair = null;
    this.refresh();
  },

  cycleUnit() {
    const s = this.state;
    const ready = s.units.filter(u => u.side === 'player' && u.hp > 0 && !u.acted);
    if (!ready.length) return;
    const i = ready.indexOf(s.selected);
    s.selected = ready[(i + 1) % ready.length];
    s.cursor = { x: s.selected.x, y: s.selected.y };
    s.mode = 'move';
    sfx.select();
    this.refresh();
  },

  async doAttack(atk, def) {
    const s = this.state;
    s.mode = 'idle'; s.forecastPair = null; s.undoSnap = null;
    atk.acted = true;
    sfx.swing();
    await sleep(160 / this.speed);
    const ev = resolveStrike(s, atk, def, rng);
    this.presentStrike(ev);
    this.afterAction();
  },

  presentStrike(ev) {
    const s = this.state;
    const { atk, def } = ev;
    if (ev.fc.combo && ev.hit) {
      s.stats.combos++;
      comboBanner(ev.fc.combo);
      sfx.combo();
    }
    if (!ev.hit) {
      floatText(def.x, def.y, 'MISS — ' + ev.fc.missReason, '#cfd8ff');
      this.log(`${atk.name} misses ${def.name} (${ev.roll} > ${ev.fc.hit}% — ${ev.fc.missReason}).`, 'bad');
      sfx.miss();
    } else {
      def.flash = true;
      floatText(def.x, def.y, (ev.crit ? 'CRIT ' : '') + '-' + ev.dmg, ev.crit ? '#ffd23e' : '#ff8a7a');
      if (ev.crit) { s.stats.crits++; shakeBoard(); sfx.crit(); } else sfx.hit();
      this.log(`${atk.name} hits ${def.name} for ${ev.dmg}${ev.crit ? ' CRITICAL' : ''}.`, ev.crit ? 'gold' : 'good');
      setTimeout(() => { def.flash = false; this.refresh(); }, 450);
    }
    if (ev.counterDmg) {
      floatText(atk.x, atk.y, 'counter -' + ev.counterDmg, '#ffb347');
      this.log(`${def.name} counters ${atk.name} for ${ev.counterDmg}.`, 'bad');
    }
    if (ev.shieldCounter) {
      floatText(def.x, def.y, 'shield counter -' + ev.shieldCounter, '#7fd4ff');
      this.log(`Shield counter burns ${def.name} for ${ev.shieldCounter} — SHIELD → COUNTER.`, 'gold');
      s.stats.combos++;
    }
    this.checkDeaths();
    this.checkBossPhase();
    this.refresh();
  },

  checkDeaths() {
    const s = this.state;
    for (const u of s.units) {
      if (u.hp <= 0 && !u.dead) {
        u.dead = true;
        floatText(u.x, u.y, '💀 ' + u.name + ' falls', '#fff');
        this.log(u.name + ' falls!', u.side === 'foe' ? 'good' : 'bad');
        if (u.side === 'foe') s.stats.kills++; else s.stats.unitsLost++;
        sfx.death();
      }
    }
  },

  checkBossPhase() {
    const s = this.state;
    const boss = s.units.find(u => u.boss && u.hp > 0);
    if (!boss || boss.phase2 || boss.hp > boss.maxHp * TUNING.bossPhaseAt) return;
    boss.phase2 = true;
    boss.atk += 3;
    boss.move += 1;
    banner('🐉 CINDERMAW ENRAGES! +3 ATK — husks rise!', 1500);
    comboBanner('BOSS PHASE 2 — burn her down before the ash spreads');
    sfx.boss();
    shakeBoard();
    for (let i = 0; i < 2; i++) {
      const spot = freeTileNear(s, boss.x, boss.y);
      if (spot) s.units.push(makeUnit('husk', 'Ash Husk', spot.x, spot.y, 'foe'));
    }
    this.log('The Matriarch enrages and calls husks from the ash!', 'bad');
    refreshIntents(s);
  },

  async doAbility(u, target, x, y) {
    const s = this.state;
    const ab = CLASSES[u.cls].ability;
    const finish = () => { u.cd = ab.cd; u.acted = true; s.mode = 'idle'; s.undoSnap = null; this.afterAction(); };
    if (ab.id === 'whirl') {
      const foes = s.units.filter(f => f.side === 'foe' && f.hp > 0 && dist(u, f) === 1);
      if (!foes.length) { this.log('Whirlwind needs an adjacent foe.', 'bad'); return this.refresh(); }
      sfx.swing();
      for (const f of foes) {
        const bonus = f.status.mark ? TUNING.markBonus : 0;
        if (f.status.mark) { f.status.mark = false; s.stats.combos++; comboBanner('MARK → EXECUTE'); }
        f.hp -= 7 + bonus;
        f.flash = true;
        floatText(f.x, f.y, '🌀 -' + (7 + bonus), '#ffd166');
      }
      this.log(u.name + ' whirlwinds ' + foes.length + ' foe(s)!', 'gold');
      this.checkDeaths(); this.checkBossPhase();
      return finish();
    }
    if (!target && ab.id !== 'nova') return;
    if (ab.id === 'mark') {
      if (target.side !== 'foe' || dist(u, target) > ab.range) return;
      target.status.mark = true;
      floatText(target.x, target.y, '🎯 MARKED', '#8be28b');
      this.log(u.name + ' marks ' + target.name + ' — next ally hit +4, cannot miss.', 'gold');
      sfx.select();
      return finish();
    }
    if (ab.id === 'nova') {
      if (dist(u, { x, y }) > ab.range) return;
      const foes = s.units.filter(f => f.side === 'foe' && f.hp > 0
        && Math.abs(f.x - x) <= 1 && Math.abs(f.y - y) <= 1);
      sfx.fire(); shakeBoard();
      floatText(x, y, '💥 CINDER NOVA', '#ffb347');
      for (const f of foes) {
        let dmg = 8;
        if (f.status.oil) {
          dmg += TUNING.oilIgniteBonus; f.status.oil = false;
          s.stats.combos++; comboBanner('OIL → IGNITE +' + TUNING.oilIgniteBonus); sfx.combo();
        }
        if (f.status.mark) { dmg += TUNING.markBonus; f.status.mark = false; }
        f.hp -= dmg; f.status.burn = Math.max(f.status.burn, 2); f.flash = true;
        floatText(f.x, f.y, '🔥 -' + dmg, '#ff8a5c');
      }
      this.log(u.name + ' novas ' + foes.length + ' foe(s) — they burn.', 'gold');
      this.checkDeaths(); this.checkBossPhase();
      return finish();
    }
    if (ab.id === 'aegis') {
      if (target.side !== 'player' || dist(u, target) > ab.range) return;
      target.hp = Math.min(target.maxHp, target.hp + 10);
      target.status.shield = 2;
      floatText(target.x, target.y, '✚ +10 🛡 SHIELD', '#7ee08a');
      this.log(u.name + ' mends and shields ' + target.name + ' — melee foes will eat a counter.', 'good');
      sfx.heal();
      return finish();
    }
    if (ab.id === 'shove') {
      if (target.side !== 'foe' || dist(u, target) !== 1) return;
      target.status.oil = true;
      const dx = Math.sign(target.x - u.x), dy = Math.sign(target.y - u.y);
      const nx = target.x + dx, ny = target.y + dy;
      const blocked = nx < 0 || ny < 0 || nx >= 12 || ny >= 9
        || TERRAIN[s.mission.rows[ny][nx]].blocked || unitAt(s, nx, ny);
      floatText(target.x, target.y, '🛢 OILED', '#e2a6ff');
      if (blocked) {
        target.hp -= 5; target.status.stun = 1;
        floatText(target.x, target.y, '💫 slammed -5 STUN', '#ffd23e');
        s.stats.combos++; comboBanner('SHOVE → SLAM + STUN'); sfx.combo();
        this.log(u.name + ' oils and slams ' + target.name + ' into rock — stunned!', 'gold');
      } else {
        target.x = nx; target.y = ny;
        if (s.mission.rows[ny][nx] === 'L') {
          target.hp -= 4;
          floatText(nx, ny, '🔥 LAVA -4', '#ff8a5c');
          s.stats.combos++; comboBanner('SHOVE → LAVA'); sfx.combo();
          this.log(u.name + ' shoves ' + target.name + ' into the lava!', 'gold');
        } else this.log(u.name + ' oils and shoves ' + target.name + ' back.', 'good');
      }
      sfx.hit();
      this.checkDeaths(); this.checkBossPhase();
      refreshIntents(s);
      return finish();
    }
  },

  afterAction() {
    const s = this.state;
    this.checkDeaths();
    if (this.checkEnd()) return;
    const next = s.units.find(u => u.side === 'player' && u.hp > 0 && !u.acted);
    s.selected = next || null;
    s.mode = next ? 'move' : 'idle';
    if (next) s.cursor = { x: next.x, y: next.y };
    refreshIntents(s);
    this.refresh();
  },

  tickStatuses(side) {
    const s = this.state;
    for (const u of s.units.filter(u => u.side === side && u.hp > 0)) {
      const terr = s.mission.rows[u.y][u.x];
      if (terr === 'S' && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + TERRAIN.S.heal);
        floatText(u.x, u.y, '💧 +5 spring', '#7ee08a');
      }
      if (u.status.burn > 0) {
        u.hp -= TUNING.burnTick;
        u.status.burn--;
        floatText(u.x, u.y, '🔥 burn -' + TUNING.burnTick, '#ff8a5c');
        this.log(u.name + ' burns for ' + TUNING.burnTick + '.', side === 'foe' ? 'good' : 'bad');
      }
      if (u.status.shield > 0) u.status.shield--;
      if (u.cd > 0) u.cd--;
    }
    this.checkDeaths();
  },

  lavaTick(side) {
    const s = this.state;
    for (const u of s.units.filter(u => u.side === side && u.hp > 0)) {
      if (s.mission.rows[u.y][u.x] === 'L') {
        u.hp -= TERRAIN.L.hazard;
        floatText(u.x, u.y, '🔥 lava -' + TERRAIN.L.hazard, '#ff8a5c');
        this.log(u.name + ' ends the turn in lava (-4).', side === 'foe' ? 'good' : 'bad');
      }
    }
    this.checkDeaths();
  },

  async endTurn() {
    const s = this.state;
    if (!s || s.phase !== 'player') return;
    s.phase = 'enemy';
    s.selected = null; s.mode = 'idle'; s.forecastPair = null; s.undoSnap = null;
    this.lavaTick('player');
    if (this.checkEnd()) return;
    banner('ENEMY PHASE', 800);
    sfx.turn();
    this.refresh();
    await sleep(650 / this.speed);
    this.tickStatuses('foe');
    if (this.checkEnd()) return;
    for (const foe of s.units.filter(u => u.side === 'foe' && u.hp > 0)) {
      if (s.phase === 'over') return;
      s.activeFoe = foe;
      if (foe.status.stun > 0) {
        foe.status.stun--;
        floatText(foe.x, foe.y, '💫 stunned — skips', '#ffd23e');
        this.log(foe.name + ' is stunned and skips.', 'good');
        this.refresh();
        await sleep(420 / this.speed);
        continue;
      }
      const plan = planMove(s, foe);
      foe.x = plan.x; foe.y = plan.y;
      sfx.move();
      this.refresh();
      await sleep(430 / this.speed);
      if (plan.beaconStrike) {
        s.beaconHp -= 6;
        shakeBoard(); sfx.hit();
        floatText(plan.target.x, plan.target.y, '🗼 BEACON -6 (' + s.beaconHp + '♥)', '#ff5a4e');
        this.log(foe.name + ' strikes the beacon! ' + s.beaconHp + '♥ left.', 'bad');
        this.refresh();
        await sleep(430 / this.speed);
      } else if (plan.strike && plan.strike.hp > 0) {
        sfx.swing();
        await sleep(150 / this.speed);
        const ev = resolveStrike(s, foe, plan.strike, rng);
        this.presentStrike(ev);
        await sleep(480 / this.speed);
      }
      if (this.checkEnd()) return;
    }
    this.lavaTick('foe');
    s.activeFoe = null;
    if (this.checkEnd()) return;
    // New player turn.
    s.turn++;
    s.phase = 'player';
    for (const u of s.units.filter(u => u.side === 'player')) { u.acted = false; u.moved = false; }
    this.tickStatuses('player');
    if (this.checkEnd()) return;
    refreshIntents(s);
    banner('TURN ' + s.turn + ' — YOUR MOVE', 850);
    sfx.turn();
    const first = s.units.find(u => u.side === 'player' && u.hp > 0);
    s.selected = first || null;
    s.mode = first ? 'move' : 'idle';
    if (first) s.cursor = { x: first.x, y: first.y };
    this.refresh();
  },

  checkEnd() {
    const s = this.state;
    if (s.phase === 'over') return true;
    const playersAlive = s.units.some(u => u.side === 'player' && u.hp > 0);
    const foesAlive = s.units.some(u => u.side === 'foe' && u.hp > 0);
    const boss = s.units.find(u => u.boss);
    let won = null;
    if (!playersAlive || s.beaconHp <= 0) won = false;
    else if (s.mission.kind === 'boss' && boss && boss.hp <= 0) won = true;
    else if (s.mission.kind === 'rout' && !foesAlive) won = true;
    else if (s.mission.kind === 'defend' && (!foesAlive || s.turn > s.mission.turns)) won = true;
    if (won === null) return false;
    s.phase = 'over';
    this.refresh();
    if (won) sfx.win(); else sfx.lose();
    setTimeout(() => showEnd(s, won,
      () => this.startMission(s.mission.id + 1),
      () => this.startMission(s.mission.id),
      () => this.openCampaign()), 700);
    return true;
  },

  toggleSound() {
    const muted = toggleMute();
    document.getElementById('btn-sound').textContent = muted ? 'Sound Off' : 'Sound On';
  },
  openCampaign() { showCampaign(id => this.startMission(id)); },
  openHelp() { showHelp(() => this.refresh()); },
};

// --- screenshot staging (?shot=cover|combo|campaign|victory) ---
function stageShot(kind) {
  if (kind === 'campaign') { game.startMission(1); game.openCampaign(); return; }
  if (kind === 'victory') {
    game.startMission(1);
    const s = game.state;
    s.turn = 6; s.stats = { kills: 6, unitsLost: 0, combos: 4, crits: 2 };
    for (const f of s.units.filter(u => u.side === 'foe')) { f.hp = 0; f.dead = true; }
    s.phase = 'over';
    game.refresh();
    showEnd(s, true, () => {}, () => {}, () => {});
    return;
  }
  if (kind === 'combo') {
    game.startMission(1);
    const s = game.state;
    const byName = n => s.units.find(u => u.name === n);
    const pyro = byName('Ignis'), brute = byName('Brute');
    pyro.x = 5; pyro.y = 4; brute.x = 7; brute.y = 4;
    byName('Husk').x = 7; byName('Husk').y = 3;
    s.units.filter(u => u.name === 'Husk')[1].x = 8;
    s.units.filter(u => u.name === 'Husk')[1].y = 5;
    brute.status.oil = true; brute.status.mark = true; brute.hp = 27;
    byName('Kael').x = 5; byName('Kael').y = 3;
    byName('Vex').x = 6; byName('Vex').y = 5;
    byName('Mira').status.shield = 2;
    s.turn = 3;
    s.selected = pyro; s.mode = 'ability';
    s.cursor = { x: 7, y: 4 };
    refreshIntents(s);
    game.log('Vex oils the Brute; Sora marks it. Ignis lines up Cinder Nova…', 'gold');
    game.hover(7, 4);
    comboBanner('OIL → IGNITE + MARK → EXECUTE', 60000);
    return;
  }
  // cover: boss mission mid-battle, forecast + overlays + ribbon + intents
  game.startMission(3);
  const s = game.state;
  const byName = n => s.units.find(u => u.name === n);
  const kael = byName('Kael'), boss = byName('Cindermaw');
  kael.x = 6; kael.y = 4;
  byName('Sora').x = 4; byName('Sora').y = 3;
  byName('Ignis').x = 4; byName('Ignis').y = 5;
  byName('Mira').x = 5; byName('Mira').y = 6; byName('Mira').status.shield = 2;
  byName('Vex').x = 6; byName('Vex').y = 6;
  byName('Brute').x = 7; byName('Brute').y = 4; byName('Brute').status.mark = true; byName('Brute').hp = 29;
  boss.x = 9; boss.y = 4; boss.hp = 41; boss.status.oil = true;
  s.turn = 4;
  s.stats.combos = 2;
  s.selected = kael; s.mode = 'attack';
  refreshIntents(s);
  game.log('Sora marks the Brute — Kael can execute. Cindermaw is oiled for Ignis.', 'gold');
  game.log('Boss enrages at 32♥. Finish the Brute, then ignite her.', '');
  game.hover(7, 4);
}

document.getElementById('btn-campaign').onclick = () => game.openCampaign();
document.getElementById('btn-help').onclick = () => game.openHelp();
document.getElementById('btn-sound').onclick = () => game.toggleSound();
document.getElementById('btn-speed').onclick = (e) => {
  game.speed = game.speed === 1 ? 2 : 1;
  e.target.textContent = 'Speed ' + game.speed + 'x';
};
attachKeyboard(game);
window.__game = game;

const shot = params.get('shot');
if (shot) stageShot(shot);
else if (params.get('mission')) game.startMission(+params.get('mission'));
else { game.startMission(1); game.openCampaign(); }
