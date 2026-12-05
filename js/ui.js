import * as THREE from 'three';
import * as C from './config.js';
import { sfx } from './audio.js';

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
    $('hWaves').textContent = C.WAVES.length;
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
    const last = g.waveIdx >= C.WAVES.length - 1;
    waveBtn.disabled = g.waveActive || last || g.over;
    if (g.waveActive) { $('waveLabel').textContent = 'Incoming!'; $('waveTimer').textContent = `${g.thieves.length + g.spawnQueue.length} thieves`; }
    else if (last) { $('waveLabel').textContent = 'Final wave'; $('waveTimer').textContent = ''; }
    else {
      $('waveLabel').textContent = 'Send wave';
      $('waveTimer').textContent = (g.firstPlaced || g.waveIdx >= 0) ? `${Math.ceil(Math.max(0, g.countdown))}s` : 'when ready';
    }
    $('hGlim').textContent = g.glimmer;
    // Heist intel: who's coming next (shown between waves)
    const next = !g.waveActive && !g.over ? C.WAVES[g.waveIdx + 1] : null;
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
      return Object.entries(C.SEEDS).map(([k, s]) => `${g.glimmer >= s.cost ? 1 : 0}${s.unlock && g.waveIdx + 1 < s.unlock ? 'L' : ''}`).join('') + (g.world.plots[this.plotIndex].seed ? 'X' : '');
    }
    if (this.sheetKind === 'tower') {
      const tw = this.tower;
      return `${tw.level}|${tw.level < 3 && g.glimmer >= C.UPGRADE_COST(tw.seed, tw.level)}|${g.satchel.includes(null)}|${g.towers.includes(tw)}|${[...(tw.combos || [])].join()}`;
    }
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
  }

  // [type, count] for a wave, biggest groups first
  lineup(w) {
    const m = new Map();
    for (const [type, n] of w.groups) m.set(type, (m.get(type) || 0) + n);
    return [...m].sort((a, b) => b[1] - a[1]);
  }

  renderIntel() {
    const g = this.g, w = C.WAVES[g.waveIdx + 1];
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
      const locked = s.unlock && g.waveIdx + 1 < s.unlock;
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
        <button class="btn-uproot" id="uprootBtn">Uproot &amp; move</button>
      </div>`;
    $('sheetX').onclick = () => this.closeSheet();
    $('growBtn').onclick = () => g.growTower(tw);
    $('uprootBtn').onclick = () => g.uproot(tw);
  }

  comboInfo(tw) {
    const active = [...(tw.combos || [])].map(k => C.COMBOS[k]);
    const partners = Object.values(C.COMBOS).filter(c => (c.a === tw.seed || c.b === tw.seed) && !active.includes(c))
      .map(c => `${C.SEEDS[c.a === tw.seed ? c.b : c.a].short} (${c.name})`);
    return `<div class="combos">${active.map(c => `<span class="on" style="--c:${c.color}">✦ ${c.name}: ${c.desc}</span>`).join('')}
      ${partners.length ? `<span>Combo idea: place next to ${partners.join(' or ')}.</span>` : ''}</div>`;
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
    $('endTitle').textContent = won ? 'Crystal City is safe!' : 'The vault is empty…';
    const stars = won ? (left >= C.TOTAL_SHARDS - 2 ? 3 : left >= C.TOTAL_SHARDS / 2 ? 2 : 1) : 0;
    $('endStars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    $('endText').textContent = won
      ? `Petra kept ${left} of ${C.TOTAL_SHARDS} shards. The Bandit Raccoons slink back to their bins, empty-pawed${lost ? ` (mostly — they got away with ${lost})` : ''}.`
      : `The Bandit Raccoons got away with every shard. Somewhere across town, a very smug raccoon is wearing your crystals as a crown.`;
    try {
      const best = +localStorage.getItem('cg_best') || 0;
      if (won && left > best) localStorage.setItem('cg_best', left);
    } catch { /* private mode */ }
    setTimeout(() => $('end').classList.add('show'), 900);
  }
}
