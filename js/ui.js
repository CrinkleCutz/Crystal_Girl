import * as THREE from 'three';
import * as C from './config.js';
import { sfx } from './audio.js';
import { record, bestStars } from './progress.js';
import { LEVELS } from './levels.js';
import { timeWord } from './sky.js';

const $ = (id) => document.getElementById(id);
const _p = new THREE.Vector3();

export class UI {
  constructor(game) {
    this.g = game;
    this.toastT = 0;
    this.bannerT = 0;
    this.sheetKind = null;
    this.buildSatchel();
    $('waveBtn').onclick = () => { sfx.click(); game.sendWave(); };
    $('sheet').addEventListener('pointerdown', e => e.stopPropagation());
    $('intel').onclick = () => (this.sheetKind === 'intel' ? this.closeSheet() : this.showSheet('intel'));
  }

  buildSatchel() {
    const el = $('satchel');
    el.innerHTML = '';
    this.slots = [];
    for (let i = 0; i < C.SATCHEL_SIZE; i++) {
      const s = document.createElement('div');
      s.className = 'slot';
      s.onpointerdown = (e) => { e.stopPropagation(); this.g.selectSlot(i); };
      el.appendChild(s);
      this.slots.push(s);
    }
  }

  refresh() {
    const g = this.g;
    $('hShards').textContent = g.vaultCount;
    $('hGlim').textContent = g.glimmer;
    $('hWave').textContent = Math.max(0, g.waveIdx + 1);
    $('hWaves').textContent = g.waves.length;
    const emb = Math.round((g.emboldened - 1) * 100);
    $('hEmb').innerHTML = `<span class="wlabel">Gang </span>+${emb}%`;
    $('hEmb').classList.toggle('on', emb > 0);
    this.slots.forEach((s, i) => {
      const it = g.satchel[i];
      s.className = 'slot' + (it ? ' full' : '') + (g.selected === i ? ' sel' : '');
      if (it) {
        const d = C.SEEDS[it.seed];
        s.style.setProperty('--c', d.color);
        s.style.setProperty('--c2', d.glow);
        if (it.shiny) s.classList.add('shiny');
        s.innerHTML = `<div class="crys"></div>${it.level > 1 ? `<span class="lv">${'★'.repeat(it.level - 1)}</span>` : ''}`;
      } else s.innerHTML = '';
    });
    this.tick();
  }

  tick() {
    const g = this.g;
    const waveBtn = $('waveBtn');
    const last = g.waveIdx >= g.waves.length - 1;
    waveBtn.disabled = g.waveActive || last || g.over;
    if (g.waveActive) { $('waveLabel').textContent = 'Incoming!'; $('waveTimer').textContent = `${g.thieves.length + g.spawnQueue.length} thieves`; }
    else if (last) { $('waveLabel').textContent = 'Final wave'; $('waveTimer').textContent = ''; }
    else {
      $('waveLabel').textContent = 'Send wave';
      $('waveTimer').textContent = (g.firstPlaced || g.waveIdx >= 0) ? `${Math.ceil(Math.max(0, g.countdown))}s` : 'when ready';
    }
    $('hGlim').textContent = g.glimmer;
    // Heist intel: who's coming next (shown between waves)
    const next = !g.waveActive && !g.over ? g.waves[g.waveIdx + 1] : null;
    const ik = next ? `${g.waveIdx}` : '';
    if (ik !== this.intelKey) {
      this.intelKey = ik;
      $('intel').classList.toggle('show', !!next);
      if (next) $('intel').innerHTML = `<small>Next heist</small>` + this.lineup(next).map(([type, n]) => {
        const d = C.THIEVES[type];
        return `<span class="chip" style="--c:${d.color}">🦝<b>×${n}</b>${d.traits.length ? `<i>${d.traits.map(t => t.split(' ')[0]).join('')}</i>` : ''}${g.seenTypes.has(type) ? '' : '<em>NEW</em>'}</span>`;
      }).join('');
    }
    // Open menus follow the game live: re-render whenever what they show has changed.
    if (this.sheetKind) {
      const key = this.sheetKey();
      if (key !== this.lastKey) this.renderSheet();
    }
  }

  // A short string capturing everything the open menu displays.
  sheetKey() {
    const g = this.g;
    if (this.sheetKind === 'seeds') {
      return Object.entries(C.SEEDS).map(([k, s]) => `${g.glimmer >= s.cost ? 1 : 0}${g.seedLocked(k) ? 'L' : ''}`).join('') + (g.world.plots[this.plotIndex].seed ? 'X' : '');
    }
    if (this.sheetKind === 'tower') {
      const tw = this.tower;
      return `${g.canMovePads && !g.world.pads[tw.pad].moved}|${tw.level}|${tw.level < 3 && g.glimmer >= C.UPGRADE_COST(tw.seed, tw.level)}|${g.satchel.includes(null)}|${g.towers.includes(tw)}|${[...(tw.combos || [])].join()}`;
    }
    if (this.sheetKind === 'pad') { const p = g.world.pads[this.padIndex]; return `${p.moved}|${g.canMovePads}|${!!p.tower}|${g.satchel.some(Boolean)}`; }
    if (this.sheetKind === 'intel') return `${g.waveIdx}|${g.waveActive}`;
    if (this.sheetKind === 'petra') {
      return Object.keys(C.ABILITIES).map(k => g.abilityLocked(k) ? 'L' : Math.ceil(g.cd[k])).join('|');
    }
    return '';
  }

  renderSheet() {
    this.lastKey = this.sheetKey();
    if (this.sheetKind === 'seeds') this.renderSeeds();
    else if (this.sheetKind === 'tower') this.renderTower();
    else if (this.sheetKind === 'petra') this.renderPetra();
    else if (this.sheetKind === 'intel') this.renderIntel();
    else if (this.sheetKind === 'pad') this.renderPad();
  }

  // [type, count] for a wave, biggest groups first
  lineup(w) {
    const m = new Map();
    for (const [type, n] of w.groups) m.set(type, (m.get(type) || 0) + n);
    return [...m].sort((a, b) => b[1] - a[1]);
  }

  renderIntel() {
    const g = this.g, w = g.waves[g.waveIdx + 1];
    if (!w || g.waveActive) return this.closeSheet();
    const cards = this.lineup(w).map(([type, n]) => {
      const d = C.THIEVES[type];
      return `<div class="mug" style="--c:${d.color}"><div class="mugface">🦝<b>×${n}</b></div>
        <div><b>${d.name}${g.seenTypes.has(type) ? '' : ' <em>NEW</em>'}</b><span>${d.blurb}</span>
        ${d.traits.length ? `<span class="traits">${d.traits.join(' · ')}</span>` : ''}</div></div>`;
    }).join('');
    $('sheet').innerHTML = `<h3>Heist intel: wave ${g.waveIdx + 2} <button aria-label="Close" id="sheetX">✕</button></h3>
      ${w.hint ? `<p class="tdesc">${w.hint}</p>` : ''}<div class="lineup">${cards}</div>`;
    $('sheetX').onclick = () => this.closeSheet();
  }

  showSheet(kind) {
    this.sheetKind = kind;
    this.renderSheet();
    $('sheet').classList.add('show');
    sfx.click();
  }

  // HUD sky dial: the sun (or moon) travels across a little sky.
  sky(hour, look) {
    const el = $('skyDial');
    const day = hour < 19.2;
    const t = day ? (hour - 6) / 13.5 : (hour - 19) / 11;     // 0 rising → 1 setting
    const a = Math.PI * (1 - Math.min(1, Math.max(0, t)));
    const x = 50 + Math.cos(a) * 38, y = 92 - Math.sin(a) * 70;
    if (!this.skyBuilt) {
      el.innerHTML = '<i class="orb"></i><span></span>';
      this.skyBuilt = true;
    }
    el.style.background = `linear-gradient(180deg, ${look.top}, ${look.mid} 60%, ${look.bot})`;
    const orb = el.firstChild;
    orb.textContent = day ? '☀️' : '🌙';
    orb.style.left = x + '%'; orb.style.top = y + '%';
    const word = timeWord(hour);
    if (el.lastChild.textContent !== word) el.lastChild.textContent = word;
    el.title = word;
  }

  frame(dt) {
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) $('toast').classList.remove('show'); }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) $('banner').classList.remove('show'); }
  }

  toast(msg, secs = 2.2) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    this.toastT = secs;
  }
  banner(title, sub) {
    const b = $('banner');
    b.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
    b.classList.add('show');
    this.bannerT = 2.4;
  }

  floater(x, y, z, text, color) {
    _p.set(x, y, z).project(this.g.camera);
    if (_p.z > 1) return;
    const el = document.createElement('div');
    el.className = 'floater';
    el.textContent = text;
    if (color) el.style.color = color;
    el.style.left = ((_p.x + 1) / 2) * innerWidth + 'px';
    el.style.top = ((1 - _p.y) / 2) * innerHeight + 'px';
    const box = $('floaters');
    if (box.children.length > 30) box.firstChild.remove();
    box.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  openSeeds(plotIndex) {
    this.plotIndex = plotIndex;
    this.showSheet('seeds');
  }
  renderSeeds() {
    if (this.g.world.plots[this.plotIndex].seed) return this.closeSheet();
    const g = this.g;
    const cards = Object.entries(C.SEEDS).map(([k, s]) => {
      const locked = g.seedLocked(k);
      const poor = g.glimmer < s.cost;
      return `<button class="seed" data-seed="${k}" ${locked || poor ? 'disabled' : ''} style="--c:${s.color};--c2:${s.glow}">
        <div class="crys"></div><div><b>${s.short}</b><span>${locked ? `Unlocks at wave ${s.unlock}` : s.desc}</span>
        <span class="cost">✦ ${s.cost} · ${s.grow}s</span></div></button>`;
    }).join('');
    $('sheet').innerHTML = `<h3>Plant a seed <button aria-label="Close" id="sheetX">✕</button></h3><div class="seeds">${cards}</div>`;
    $('sheetX').onclick = () => this.closeSheet();
    $('sheet').querySelectorAll('.seed').forEach(b => (b.onclick = () => g.plant(this.plotIndex, b.dataset.seed)));
  }

  openTower(tw) {
    this.tower = tw;
    this.showSheet('tower');
  }
  renderTower() {
    const g = this.g, tw = this.tower, s = C.SEEDS[tw.seed];
    if (!g.towers.includes(tw)) return this.closeSheet();
    const max = tw.level >= 3;
    const cost = max ? 0 : C.UPGRADE_COST(tw.seed, tw.level);
    $('sheet').innerHTML = `<h3>${tw.shiny ? 'Prismatic ' : ''}${s.name} ${'★'.repeat(tw.level)}<button aria-label="Close" id="sheetX">✕</button></h3>
      <p class="tdesc">${s.desc}</p>
      ${this.comboInfo(tw)}
      <div class="tower-actions">
        <button class="btn-grow" id="growBtn" ${max || g.glimmer < cost ? 'disabled' : ''}>${max ? 'Fully grown' : `Grow ✦${cost}`}</button>
        <button class="btn-uproot" id="uprootBtn">Uproot</button>
      </div>
      ${g.canMovePads && !g.world.pads[tw.pad].moved ? '<div class="tower-actions"><button class="btn-uproot" id="padMoveBtn">Move this pad (once, before wave 1)</button></div>' : ''}`;
    $('sheetX').onclick = () => this.closeSheet();
    $('growBtn').onclick = () => g.growTower(tw);
    $('uprootBtn').onclick = () => g.uproot(tw);
    if ($('padMoveBtn')) $('padMoveBtn').onclick = () => g.startMove(tw.pad);
  }

  comboInfo(tw) {
    const active = [...(tw.combos || [])].map(k => C.COMBOS[k]);
    const partners = Object.values(C.COMBOS).filter(c => (c.a === tw.seed || c.b === tw.seed) && !active.includes(c))
      .map(c => `${C.SEEDS[c.a === tw.seed ? c.b : c.a].short} (${c.name})`);
    return `<div class="combos">${active.map(c => `<span class="on" style="--c:${c.color}">✦ ${c.name}: ${c.desc}</span>`).join('')}
      ${partners.length ? `<span>Combo idea: place next to ${partners.join(' or ')}.</span>` : ''}</div>`;
  }

  openPad(i) { this.padIndex = i; this.showSheet('pad'); }
  renderPad() {
    const g = this.g, p = g.world.pads[this.padIndex];
    if (p.tower || !g.canMovePads) return this.closeSheet();
    const hint = g.satchel.some(Boolean) ? 'To put a crystal here, tap it in your satchel first.' : 'Grow a crystal in the garden, then set it down here.';
    $('sheet').innerHTML = `<h3>Stone pad <button aria-label="Close" id="sheetX">✕</button></h3>
      <p class="tdesc">${hint}</p>
      <p class="tdesc">Before wave 1 you can move each pad once, to a better spot by the road.</p>
      <div class="tower-actions"><button class="btn-grow" id="moveBtn" ${p.moved ? 'disabled' : ''}>${p.moved ? 'Already moved' : 'Move this pad'}</button></div>`;
    $('sheetX').onclick = () => this.closeSheet();
    $('moveBtn').onclick = () => g.startMove(this.padIndex);
  }

  openPetra() { this.showSheet('petra'); }
  renderPetra() {
    const g = this.g;
    const cards = Object.entries(C.ABILITIES).map(([k, a]) => {
      const locked = g.abilityLocked(k), cd = Math.ceil(g.cd[k]);
      const state = locked ? `Unlocks at wave ${a.unlock}` : cd > 0 ? `Recharging… ${cd}s` : 'Ready!';
      return `<button class="power ${locked || cd > 0 ? '' : 'ready'}" data-k="${k}" ${locked || cd > 0 ? 'disabled' : ''}>
        <i>${a.icon}</i><div><b>${a.name}</b><span>${a.desc}</span><span class="state">${state}</span></div></button>`;
    }).join('');
    $('sheet').innerHTML = `<h3>Crystal Girl's powers <button aria-label="Close" id="sheetX">✕</button></h3><div class="powers">${cards}</div>`;
    $('sheetX').onclick = () => this.closeSheet();
    $('sheet').querySelectorAll('.power').forEach(b => (b.onclick = () => g.useAbility(b.dataset.k)));
  }

  closeSheet() {
    this.sheetKind = null; this.lastKey = null;
    this.g.focusTower = null;
    $('sheet').classList.remove('show');
  }

  showEnd(won, left, lost) {
    const g = this.g, L = LEVELS[g.levelIdx];
    const last = g.levelIdx === LEVELS.length - 1;
    $('endTitle').textContent = won ? (last ? 'Every season is safe!' : `${L.name} is safe!`) : 'The vault is empty…';
    const stars = won ? (left >= C.TOTAL_SHARDS - 2 ? 3 : left >= C.TOTAL_SHARDS / 2 ? 2 : 1) : 0;
    $('endStars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    $('endText').textContent = won
      ? `Petra kept ${left} of ${C.TOTAL_SHARDS} shards. The Bandit Raccoons slink back to their bins, empty-pawed${lost ? ` (mostly: they got away with ${lost})` : ''}.` +
        (last ? ' Crystal City sleeps soundly, all year round.' : ` Next stop: ${LEVELS[g.levelIdx + 1].name}.`)
      : `The Bandit Raccoons got away with every shard. Somewhere across town, a very smug raccoon is wearing your crystals as a crown.`;
    record(g.levelIdx, won, stars, g.difficulty);
    $('nextBtn').style.display = won && !last ? '' : 'none';
    $('againBtn').textContent = won ? 'Replay this map' : 'Try again';
    setTimeout(() => $('end').classList.add('show'), 900);
  }

  // Difficulty picker on the title screen
  renderDifficulty(onPick) {
    const cur = this.g.difficulty;
    $('diffPick').innerHTML = C.DIFFICULTY.map((D, i) =>
      `<button class="diff diff-${D.id}${i === cur ? ' on' : ''}" data-d="${i}" role="radio" aria-checked="${i === cur}"><span>${D.icon}</span>${D.name}</button>`).join('');
    $('diffBlurb').textContent = C.DIFFICULTY[cur].blurb;
    $('diffPick').querySelectorAll('.diff').forEach(b => (b.onclick = () => { onPick(+b.dataset.d); this.renderDifficulty(onPick); }));
  }

  // Season picker
  renderLevels(isUnlocked, onPick) {
    $('levelCards').innerHTML = LEVELS.map((L, i) => {
      const open = isUnlocked(i), best = bestStars(i, this.g.difficulty);
      return `<button class="lvl lvl-${L.id}" data-i="${i}" ${open ? '' : 'disabled'}>
        <span class="lvl-icon">${open ? L.icon : '🔒'}</span>
        <span class="lvl-text"><b>${i + 1}. ${L.name}</b><small>${L.season} · ${'●'.repeat(i + 1)}${'○'.repeat(LEVELS.length - 1 - i)}</small>
        <span>${open ? L.blurb : 'Win the season before to unlock.'}</span></span>
        <span class="lvl-stars">${best ? '★'.repeat(best) + '☆'.repeat(3 - best) : ''}</span></button>`;
    }).join('');
    $('levelCards').querySelectorAll('.lvl').forEach(b => (b.onclick = () => onPick(+b.dataset.i)));
    const D = C.DIFFICULTY[this.g.difficulty];
    $('diffNow').innerHTML = `${D.icon} <b>${D.name}</b> <small>(change it on the title screen)</small>`;
  }
}
