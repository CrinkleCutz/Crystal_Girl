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
    $('burstBtn').onclick = () => game.armBurst();
    $('sheet').addEventListener('pointerdown', e => e.stopPropagation());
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
    $('burstBtn').classList.toggle('armed', g.burstArmed);
    if (this.sheetKind === 'seeds') this.renderSeeds();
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
    $('burstCd').style.transform = `scaleY(${g.burstCd / C.BURST_COOLDOWN})`;
    $('burstBtn').disabled = g.burstCd > 0;
    $('hGlim').textContent = g.glimmer;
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
    this.sheetKind = 'seeds';
    this.plotIndex = plotIndex;
    this.renderSeeds();
    $('sheet').classList.add('show');
    sfx.click();
  }
  renderSeeds() {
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
    this.sheetKind = 'tower';
    const g = this.g, s = C.SEEDS[tw.seed];
    const max = tw.level >= 3;
    const cost = max ? 0 : C.UPGRADE_COST(tw.seed, tw.level);
    $('sheet').innerHTML = `<h3>${tw.shiny ? 'Prismatic ' : ''}${s.name} ${'★'.repeat(tw.level)}<button aria-label="Close" id="sheetX">✕</button></h3>
      <p class="tdesc">${s.desc}</p>
      <div class="tower-actions">
        <button class="btn-grow" id="growBtn" ${max || g.glimmer < cost ? 'disabled' : ''}>${max ? 'Fully grown' : `Grow ✦${cost}`}</button>
        <button class="btn-uproot" id="uprootBtn">Uproot &amp; move</button>
      </div>`;
    $('sheetX').onclick = () => this.closeSheet();
    $('growBtn').onclick = () => g.growTower(tw);
    $('uprootBtn').onclick = () => g.uproot(tw);
    $('sheet').classList.add('show');
    sfx.click();
  }

  closeSheet() {
    this.sheetKind = null;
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
