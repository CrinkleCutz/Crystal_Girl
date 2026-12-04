import * as THREE from 'three';
import * as C from './config.js';
import { buildWorld, BOUNDS } from './world.js';
import * as M from './models.js';
import { tex } from './textures.js';
import { sfx, startMusic } from './audio.js';
import { UI } from './ui.js';

const _v = new THREE.Vector3();
const PETRA_QUIPS = ['Hey! Those are mine!', 'Put that DOWN.', 'Not my shards!', 'Seriously?!', 'Drop it, bandit!'];
const RACCOON_QUIPS = ['Yoink!', 'Mine now!', 'Hehehe!', 'Shiny!!', 'Gotta go fast!', 'For the bins!'];
const pickOne = (a) => a[(Math.random() * a.length) | 0];

export class Game {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.world = buildWorld(scene);
    this.path = this.world.path;
    this.fx = new FX(scene);
    this.ui = new UI(this);
    this.petra = M.petra();
    this.petra.position.set(2.8, 0, -12.2);
    this.petra.rotation.y = Math.PI;
    this.petra.scale.setScalar(1.35);
    scene.add(this.petra);
    this.petraTarget = this.petra.position.clone();
    this.petraCast = 0;
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.visible = false;
    scene.add(this.rangeRing);
    this.burstRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#7fead8', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.burstRing.rotation.x = -Math.PI / 2; this.burstRing.visible = false;
    scene.add(this.burstRing);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.reset();
  }

  reset() {
    for (const t of this.thieves ?? []) this.scene.remove(t.mesh);
    for (const s of this.loose ?? []) this.scene.remove(s.mesh);
    for (const s of this.shots ?? []) if (s.mesh) this.scene.remove(s.mesh);
    for (const p of this.world.pads) if (p.tower) { this.world.root.remove(p.tower.mesh); p.tower = null; }
    for (const pl of this.world.plots) { if (pl.plant) pl.group.remove(pl.plant); pl.plant = null; pl.seed = null; }
    this.fx.clear();
    this.thieves = []; this.loose = []; this.towers = []; this.shots = [];
    this.vaultCount = C.TOTAL_SHARDS; this.lost = 0;
    this.glimmer = C.START_GLIMMER;
    this.satchel = new Array(C.SATCHEL_SIZE).fill(null);
    this.selected = -1;
    this.waveIdx = -1; this.spawnQueue = []; this.waveActive = false;
    this.countdown = 40; this.firstPlaced = false;
    this.burstCd = 0; this.burstArmed = false;
    this.speed = 1; this.time = 0;
    this.over = false; this.paused = false;
    this.tutorial = 0;
    this.focusTower = null;
    this.updateVault();
    this.ui.refresh();
    this.ui.toast('Tap a garden plot to plant your first crystal seed.', 6);
  }

  get night() { return Math.max(0, this.waveIdx + (this.waveActive ? 1 : 0.5)) / C.WAVES.length; }

  get emboldened() { return 1 + this.lost * C.EMBOLDEN_PER_SHARD; }
  get carried() { return this.thieves.reduce((n, t) => n + t.carrying, 0); }

  // ---------------- Input ----------------
  pick(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.root.children, true);
    let ground = null;
    this.raycaster.ray.intersectPlane(this.groundPlane, _v) && (ground = _v.clone());
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o) return { ...o.userData.pick, ground };
    }
    // generous fallback: nearest plot/pad/tower to ground point
    if (ground) {
      let best = null, bd = 1.4;
      this.world.plots.forEach((p, i) => { const d = Math.hypot(p.x - ground.x, p.z - ground.z); if (d < bd) { bd = d; best = { kind: 'plot', index: i }; } });
      this.world.pads.forEach((p, i) => { const d = Math.hypot(p.x - ground.x, p.z - ground.z); if (d < bd) { bd = d; best = { kind: 'pad', index: i }; } });
      if (best) return { ...best, ground };
    }
    return { kind: 'ground', ground };
  }

  tap(x, y) {
    if (this.over || this.paused) return;
    const hit = this.pick(x, y);
    if (this.burstArmed) {
      if (hit.ground) this.doBurst(hit.ground.x, hit.ground.z);
      return;
    }
    if (hit.kind === 'plot') return this.tapPlot(hit.index);
    if (hit.kind === 'pad') {
      const pad = this.world.pads[hit.index];
      if (pad.tower) return this.openTower(pad.tower);
      return this.tapPad(hit.index);
    }
    this.ui.closeSheet();
    this.focusTower = null;
    if (this.selected >= 0) { this.selected = -1; this.ui.refresh(); }
  }

  tapPlot(i) {
    const plot = this.world.plots[i];
    this.walkPetra(plot.x - 1.4, plot.z + 0.6);
    if (!plot.seed) return this.ui.openSeeds(i);
    if (plot.t < 1) {
      plot.t = Math.min(1, plot.t + 0.9 / C.SEEDS[plot.seed].grow);
      plot.hum = 0.4;
      sfx.boost();
      this.fx.sparkle(plot.x, 0.8, plot.z, C.SEEDS[plot.seed].glow, 6);
      if (this.tutorial === 1) { this.tutorial = 2; this.ui.toast('It grows on its own. When it shines, tap to harvest.', 4); }
      return;
    }
    const slot = this.satchel.indexOf(null);
    if (slot < 0) { sfx.deny(); return this.ui.toast('Satchel full! Place a crystal on a stone pad first.'); }
    const shiny = this.waveIdx >= 1 && Math.random() < 0.14;
    this.satchel[slot] = { seed: plot.seed, level: 1, shiny };
    this.fx.sparkle(plot.x, 1, plot.z, '#ffffff', shiny ? 40 : 16);
    if (shiny) { this.ui.banner('Prismatic!', 'A rare rainbow crystal: +50% power'); sfx.upgrade(); }
    plot.group.remove(plot.plant); plot.plant = null; plot.seed = null;
    sfx.ready();
    this.selected = slot;
    if (this.tutorial <= 2) { this.tutorial = 3; this.ui.toast('Now tap a stone pad by the road to set it down.', 5); }
    this.ui.refresh();
  }

  plant(i, seed) {
    const s = C.SEEDS[seed], plot = this.world.plots[i];
    if (this.glimmer < s.cost || plot.seed) { sfx.deny(); return; }
    this.glimmer -= s.cost;
    plot.seed = seed; plot.t = 0; plot.hum = 0;
    plot.plant = new THREE.Group();
    const sprout = M.crystal(s.color, 0.6, 0.18, 0.7);
    plot.plant.add(sprout);
    for (let k = 0; k < 4; k++) {
      const c = M.crystal(s.color, 0.35, 0.1, 0.7);
      const a = k * 1.57 + 0.4;
      c.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
      c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      plot.plant.add(c);
    }
    plot.plant.position.y = 0.3;
    plot.plant.scale.setScalar(0.15);
    plot.group.add(plot.plant);
    sfx.plant();
    this.fx.sparkle(plot.x, 0.5, plot.z, s.glow, 10);
    this.ui.closeSheet();
    if (this.tutorial === 0) { this.tutorial = 1; this.ui.toast('Tap the sprout to hum to it. It grows faster!', 4); }
    this.ui.refresh();
  }

  tapPad(i) {
    if (this.selected < 0) {
      this.ui.toast(this.satchel.some(Boolean) ? 'Pick a crystal from your satchel first.' : 'Grow a crystal in the garden, then set it down here.');
      return;
    }
    const item = this.satchel[this.selected];
    this.satchel[this.selected] = null;
    this.selected = -1;
    this.placeTower(i, item.seed, item.level, item.shiny);
    this.ui.refresh();
  }

  placeTower(padIndex, seed, level, shiny = false) {
    const pad = this.world.pads[padIndex];
    const mesh = M.crystalTower(seed, level);
    mesh.position.set(pad.x, 0.2, pad.z);
    mesh.traverse(o => { o.userData.pick = { kind: 'pad', index: padIndex }; });
    this.world.root.add(mesh);
    const tower = { seed, level, shiny, pad: padIndex, mesh, cd: 0.3, x: pad.x, z: pad.z, pop: 0, aim: 0 };
    pad.tower = tower;
    this.towers.push(tower);
    sfx.place();
    this.fx.ring(pad.x, pad.z, C.SEEDS[seed].color, 2.2);
    this.fx.sparkle(pad.x, 1, pad.z, C.SEEDS[seed].glow, 18);
    this.castPetra();
    if (!this.firstPlaced) {
      this.firstPlaced = true;
      this.countdown = Math.min(this.countdown, 14);
      this.ui.toast('Nice! Plant more, or tap "Send wave" when ready.', 5);
      this.tutorial = 4;
    }
  }

  openTower(tower) {
    this.focusTower = tower;
    if (this.selected >= 0) { this.selected = -1; this.ui.refresh(); }
    this.ui.openTower(tower);
  }

  growTower(tower) {
    if (tower.level >= 3) return;
    const cost = C.UPGRADE_COST(tower.seed, tower.level);
    if (this.glimmer < cost) { sfx.deny(); return; }
    this.glimmer -= cost;
    this.rebuildTower(tower, tower.level + 1);
    sfx.upgrade();
    this.fx.sparkle(tower.x, 1.5, tower.z, C.SEEDS[tower.seed].glow, 30);
    this.fx.ring(tower.x, tower.z, '#ffd36b', 3);
    this.castPetra();
    this.ui.openTower(tower);
    this.ui.refresh();
  }

  uproot(tower) {
    const slot = this.satchel.indexOf(null);
    if (slot < 0) { sfx.deny(); return this.ui.toast('Satchel full!'); }
    this.satchel[slot] = { seed: tower.seed, level: tower.level, shiny: tower.shiny };
    this.world.root.remove(tower.mesh);
    this.world.pads[tower.pad].tower = null;
    this.towers = this.towers.filter(t => t !== tower);
    this.fx.sparkle(tower.x, 1, tower.z, '#ffffff', 14);
    sfx.plant();
    this.focusTower = null;
    this.ui.closeSheet();
    this.selected = slot;
    this.ui.refresh();
  }

  rebuildTower(tower, level) {
    this.world.root.remove(tower.mesh);
    tower.level = level;
    tower.mesh = M.crystalTower(tower.seed, level);
    tower.mesh.position.set(tower.x, 0.2, tower.z);
    tower.mesh.traverse(o => { o.userData.pick = { kind: 'pad', index: tower.pad }; });
    tower.pop = 1;
    this.world.root.add(tower.mesh);
  }

  selectSlot(i) {
    if (!this.satchel[i]) return;
    this.selected = this.selected === i ? -1 : i;
    this.burstArmed = false;
    this.focusTower = null;
    this.ui.closeSheet();
    sfx.click();
    this.ui.refresh();
  }

  armBurst() {
    if (this.burstCd > 0) { sfx.deny(); return; }
    this.burstArmed = !this.burstArmed;
    this.selected = -1;
    if (this.burstArmed) this.ui.toast('Tap the road to erupt crystal!', 2.5);
    this.ui.refresh();
  }

  doBurst(x, z) {
    this.burstArmed = false;
    this.burstCd = C.BURST_COOLDOWN;
    sfx.burst();
    this.castPetra();
    this.fx.ring(x, z, '#7fead8', C.BURST_RADIUS * 2.2);
    this.fx.spikes(x, z, C.BURST_RADIUS);
    let n = 0;
    for (const t of this.thieves) {
      if (Math.hypot(t.x - x, t.z - z) < C.BURST_RADIUS) {
        t.frozen = C.BURST_FREEZE; n++;
        this.damage(t, 12);
        this.fx.encase(t);
      }
    }
    if (n >= 4) this.ui.floater(x, 1.5, z, `Crystal combo ×${n}!`, '#7fead8');
    this.ui.refresh();
  }

  walkPetra(x, z) { this.petraTarget.set(x, 0, z); }
  castPetra() { this.petraCast = 0.8; }

  // ---------------- Waves ----------------
  sendWave() {
    if (this.waveActive || this.over || this.waveIdx >= C.WAVES.length - 1) return;
    if (this.countdown > 1 && this.waveIdx >= 0) {
      const bonus = Math.floor(this.countdown) * C.EARLY_CALL_BONUS;
      if (bonus > 0) { this.glimmer += bonus; this.ui.floater(-8, 2, 17, `+${bonus} early!`); }
    }
    this.waveIdx++;
    this.waveActive = true;
    const w = C.WAVES[this.waveIdx];
    this.spawnQueue = [];
    for (const [type, count, gap, delay] of w.groups) {
      for (let k = 0; k < count; k++) this.spawnQueue.push({ type, at: this.time + delay + k * gap });
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    sfx.wave();
    startMusic(true);
    this.ui.banner(`Wave ${this.waveIdx + 1}`, w.hint || '');
    this.ui.closeSheet();
    this.ui.refresh();
  }

  spawn(type, s = 0, dir = 1) {
    const def = C.THIEVES[type];
    const mesh = M.raccoon(type);
    mesh.scale.setScalar(def.scale);
    const hpScale = (1 + Math.max(0, this.waveIdx) * C.WAVE_HP_GROWTH) * this.emboldened;
    const hpBg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#1b1320', depthTest: false }));
    hpBg.scale.set(1, 0.12, 1);
    const hpFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#7dff9a', depthTest: false }));
    hpFg.center.set(0, 0.5); hpFg.scale.set(1, 0.12, 1);
    hpBg.renderOrder = 10; hpFg.renderOrder = 11;
    const bar = new THREE.Group(); bar.add(hpBg, hpFg);
    bar.position.y = 1.55; bar.visible = false;
    mesh.add(bar);
    const carryG = new THREE.Group(); carryG.position.y = 1.7; mesh.add(carryG);
    if (this.lost > 0) {
      // emboldened gang members glow red-eyed
      mesh.traverse(o => { if (o.isMesh && o.material.emissive && o.material.color.getHexString() === 'ffffff') o.material = M.mat('#ff6a6a', { emissive: '#ff3030', emissiveIntensity: 1 }); });
    }
    const t = {
      type, def, mesh, bar, hpFg, carryG,
      hp: def.hp * hpScale, maxHp: def.hp * hpScale,
      s, dir, carrying: 0, slow: 0, slowF: 1, frozen: 0, x: 0, z: 0, phase: Math.random() * 6, split: false, dead: false,
    };
    const p = this.path.at(s); t.x = p.x; t.z = p.z;
    mesh.position.set(p.x, 0, p.z);
    this.scene.add(mesh);
    this.thieves.push(t);
    return t;
  }

  damage(t, amount) {
    if (t.dead) return;
    t.hp -= amount;
    t.hurt = 0.12;
    t.bar.visible = true;
    if (t.type === 'boss' && !t.split && t.hp < t.maxHp * 0.5) {
      t.split = true;
      if (t.mesh.userData.sack) t.mesh.userData.sack.visible = false;
      sfx.bossSack();
      this.ui.floater(t.x, 3.5, t.z, 'The sack bursts!', '#ffb0a0');
      for (let k = 0; k < 5; k++) {
        const c = this.spawn('sneak', Math.max(0, t.s - 0.3 - k * 0.35), t.dir);
        c.hp = c.maxHp = c.maxHp * 0.7;
        c.mesh.position.y = 2;
        c.hop = 0.6;
      }
    }
    if (t.hp <= 0) this.kill(t);
  }

  kill(t) {
    t.dead = true;
    this.scene.remove(t.mesh);
    sfx.poof();
    this.fx.puff(t.x, 0.6, t.z);
    const reward = t.def.reward;
    this.glimmer += reward;
    this.ui.floater(t.x, 1.6, t.z, `+${reward}✦`);
    for (let k = 0; k < t.carrying; k++) this.dropShard(t.s - k * 0.4);
    t.carrying = 0;
  }

  dropShard(s) {
    const color = ['#ff9ec7', '#b38cff', '#7fead8'][Math.floor(Math.random() * 3)];
    const mesh = M.crystal(color, 0.45, 0.16, 1.1);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(1.3); glow.position.y = 0.4; mesh.add(glow);
    s = Math.max(0, s);
    const p = this.path.at(s);
    mesh.position.set(p.x, 0.3, p.z);
    this.scene.add(mesh);
    this.loose.push({ s, mesh, claimed: false, t: 0 });
  }

  updateVault() {
    this.world.shardMeshes.forEach((m, i) => (m.visible = i < this.vaultCount));
    this.world.vaultGlow.intensity = 4 + this.vaultCount * 0.6;
  }

  // ---------------- Main update ----------------
  update(dt) {
    if (this.paused || this.over) return;
    dt *= this.speed;
    this.time += dt;
    const L = this.path.length;

    // Countdown & spawns
    if (!this.waveActive && this.waveIdx < C.WAVES.length - 1) {
      if (this.firstPlaced || this.waveIdx >= 0) this.countdown -= dt;
      if (this.countdown <= 0) this.sendWave();
    }
    while (this.spawnQueue.length && this.spawnQueue[0].at <= this.time) {
      const q = this.spawnQueue.shift();
      const t = this.spawn(q.type);
      t.hop = 0.5;
      this.popCan();
    }

    // Plots grow
    for (const plot of this.world.plots) {
      if (!plot.seed) { plot.ring.material.color.set('#ffffff'); plot.ring.material.opacity = this.tutorial === 0 ? 0.6 + Math.sin(this.time * 6) * 0.4 : 0.15; continue; }
      const def = C.SEEDS[plot.seed];
      if (plot.t < 1) {
        plot.t = Math.min(1, plot.t + dt / def.grow);
        if (plot.t >= 1) { sfx.ready(); this.fx.sparkle(plot.x, 1.2, plot.z, def.glow, 20); }
      }
      plot.hum = Math.max(0, (plot.hum || 0) - dt);
      const sc = 0.15 + plot.t * 0.85 + plot.hum * 0.3;
      plot.plant.scale.setScalar(sc);
      if (plot.t >= 1) {
        plot.plant.position.y = 0.3 + Math.abs(Math.sin(this.time * 4)) * 0.18;
        plot.plant.rotation.y += dt * 1.5;
        plot.ring.material.color.set(def.color);
        plot.ring.material.opacity = 0.55 + Math.sin(this.time * 6) * 0.3;
      } else {
        plot.ring.material.opacity = 0.12;
        plot.ring.material.color.set('#7fead8');
      }
    }

    // Thieves
    for (const t of this.thieves) {
      if (t.dead) continue;
      if (t.frozen > 0) { t.frozen -= dt; continue; }
      t.slow = Math.max(0, t.slow - dt);
      const slowF = t.slow > 0 ? t.slowF : 1;
      const v = t.def.speed * slowF * (1 + (this.emboldened - 1) * 0.35);
      t.s += t.dir * v * dt;
      if (t.dir > 0) {
        // grab a loose shard on the way in
        for (const sh of this.loose) {
          if (!sh.claimed && Math.abs(sh.s - t.s) < 0.5) {
            sh.claimed = true; t.carrying++;
            this.scene.remove(sh.mesh);
            sfx.steal();
            if (t.carrying >= t.def.carry) { t.dir = -1; break; }
          }
        }
        if (t.s >= L) {
          t.s = L;
          const take = Math.min(t.def.carry - t.carrying, this.vaultCount);
          if (take > 0) {
            this.vaultCount -= take; t.carrying += take;
            this.updateVault();
            sfx.steal();
            this.ui.floater(t.x, 2, t.z, `-${take}◆`, '#ff9ec7');
            if (Math.random() < 0.5) setTimeout(() => this.ui.floater(this.petra.position.x, 3.2, this.petra.position.z, pickOne(PETRA_QUIPS), '#c4fff6'), 300);
            t.alarm = 0.8;
            this.fx.sparkle(C.VAULT_POS[0], 1, C.VAULT_POS[1], '#ff9ec7', 10);
          } else if (!t.carrying) {
            sfx.giggle();
          }
          t.dir = -1;
          this.ui.refresh();
        }
      } else if (t.s <= 0) {
        // escaped!
        t.dead = true;
        this.scene.remove(t.mesh);
        if (t.carrying) {
          this.lost += t.carrying;
          sfx.escape();
          this.ui.floater(t.x, 2, t.z, `${pickOne(RACCOON_QUIPS)} (−${t.carrying}◆)`, '#ff7a6a');
          this.ui.toast(`The gang grows bolder… (+${Math.round((this.emboldened - 1) * 100)}%)`, 2.5);
          this.ui.refresh();
        }
      }
      const p = this.path.at(t.s);
      t.x = p.x; t.z = p.z;
    }
    this.thieves = this.thieves.filter(t => !t.dead);

    // Loose shards roll home
    for (const sh of this.loose) {
      if (sh.claimed) continue;
      sh.t += dt;
      sh.s += dt * 1.6;
      const p = this.path.at(sh.s);
      sh.mesh.position.set(p.x, 0.35 + Math.abs(Math.sin(sh.t * 6)) * 0.3, p.z);
      sh.mesh.rotation.y += dt * 4;
      if (sh.s >= L) {
        sh.claimed = true;
        this.scene.remove(sh.mesh);
        this.vaultCount++;
        this.updateVault();
        sfx.returned();
        this.ui.refresh();
      }
    }
    this.loose = this.loose.filter(s => !s.claimed);

    // Towers
    for (const tw of this.towers) this.updateTower(tw, dt);
    this.updateShots(dt);

    // Burst cooldown
    if (this.burstCd > 0) this.burstCd = Math.max(0, this.burstCd - dt);

    // Wave end / win / lose
    if (this.vaultCount + this.loose.length + this.carried === 0) return this.end(false);
    if (this.waveActive && !this.spawnQueue.length && !this.thieves.length && !this.loose.length) {
      this.waveActive = false;
      const bonus = 12 + (this.waveIdx + 1) * 3;
      this.glimmer += bonus;
      if (this.waveIdx >= C.WAVES.length - 1) return this.end(true);
      this.countdown = C.WAVE_GAP;
      startMusic(false);
      this.ui.banner('Wave cleared!', `+${bonus}✦ glimmer`);
      if (this.waveIdx === 2) setTimeout(() => this.ui.toast('Citrine seeds unlock next wave!', 3), 1600);
      this.ui.refresh();
    }
    this.ui.tick();
  }

  updateTower(tw, dt) {
    const def = C.SEEDS[tw.seed];
    const L = tw.level - 1;
    const range = def.range + C.LEVEL_RANGE[L];
    const dmg = def.dmg * C.LEVEL_MULT[L] * (tw.shiny ? 1.5 : 1);
    tw.cd -= dt;
    tw.pop = Math.max(0, tw.pop - dt * 2);
    const core = tw.mesh.userData.core;
    core.material.emissiveIntensity = 0.5 + tw.pop + Math.max(0, tw.flash = (tw.flash || 0) - dt * 4);
    tw.mesh.scale.setScalar(1 + Math.sin(tw.pop * Math.PI) * 0.25);
    if (tw.mesh.userData.halo) tw.mesh.userData.halo.rotation.x += dt * 2;
    if (tw.shiny) { const m = tw.mesh.userData.mat; m.color.setHSL((this.time * 0.25) % 1, 0.8, 0.72); m.emissive.copy(m.color); }

    if (tw.seed === 'rose') {
      if (tw.cd > 0) return;
      let any = false;
      for (const t of this.thieves) {
        if (Math.hypot(t.x - tw.x, t.z - tw.z) <= range) {
          t.slow = 0.6; t.slowF = 1 - def.slow - L * 0.05;
          this.damage(t, dmg); any = true;
        }
      }
      tw.cd = def.rate;
      if (any) { tw.flash = 0.4; this.fx.ring(tw.x, tw.z, def.color, range * 2, 0.5, 0.25); }
      return;
    }
    if (tw.cd > 0) return;
    const target = this.pickTarget(tw.x, tw.z, range);
    if (!target) return;
    tw.cd = def.rate;
    tw.flash = 1;
    sfx.shoot(tw.seed);
    const top = new THREE.Vector3(tw.x, 1.6 + tw.level * 0.45, tw.z);
    if (tw.seed === 'amethyst') {
      this.shots.push({ kind: 'dart', pos: top, target, dmg, color: def.color, mesh: this.fx.dart(def.color) });
    } else if (tw.seed === 'geode') {
      // lead the target a bit
      const lead = this.path.at(target.s + target.dir * target.def.speed * 0.6);
      this.shots.push({ kind: 'geode', from: top.clone(), to: new THREE.Vector3(lead.x, 0.2, lead.z), t: 0, dur: 0.7, dmg, splash: def.splash + L * 0.25, mesh: this.fx.geode(def.color) });
    } else if (tw.seed === 'citrine') {
      let from = top, hitSet = new Set(), cur = target;
      for (let k = 0; k < def.chain + L; k++) {
        if (!cur) break;
        hitSet.add(cur);
        const to = new THREE.Vector3(cur.x, 0.8, cur.z);
        this.fx.beam(from, to, def.color);
        this.damage(cur, dmg * (k ? 0.75 : 1));
        from = to;
        let nb = null, nd = 3.2;
        for (const o of this.thieves) {
          if (hitSet.has(o) || o.dead) continue;
          const d = Math.hypot(o.x - cur.x, o.z - cur.z);
          if (d < nd) { nd = d; nb = o; }
        }
        cur = nb;
      }
    }
  }

  pickTarget(x, z, range) {
    let best = null, bestScore = -Infinity;
    for (const t of this.thieves) {
      if (t.dead) continue;
      if (Math.hypot(t.x - x, t.z - z) > range) continue;
      // carriers heading home are top priority, the closest to escaping first
      const score = t.carrying > 0 && t.dir < 0 ? 1000 - t.s : t.s;
      if (score > bestScore) { bestScore = score; best = t; }
    }
    return best;
  }

  updateShots(dt) {
    for (const s of this.shots) {
      if (s.kind === 'dart') {
        const tgt = new THREE.Vector3(s.target.x, 0.8 * s.target.def.scale, s.target.z);
        const d = tgt.clone().sub(s.pos);
        const step = 16 * dt;
        if (d.length() <= step || s.target.dead) {
          if (!s.target.dead) { this.damage(s.target, s.dmg); sfx.hit(); this.fx.sparkle(tgt.x, tgt.y, tgt.z, s.color, 4); }
          s.done = true;
        } else {
          s.pos.add(d.normalize().multiplyScalar(step));
          s.mesh.position.copy(s.pos);
          s.mesh.lookAt(tgt);
        }
      } else if (s.kind === 'geode') {
        s.t += dt;
        const k = Math.min(1, s.t / s.dur);
        s.mesh.position.lerpVectors(s.from, s.to, k);
        s.mesh.position.y += Math.sin(k * Math.PI) * 2.6;
        s.mesh.rotation.x += dt * 8;
        if (k >= 1) {
          s.done = true;
          sfx.shatter();
          this.fx.shatter(s.to.x, s.to.z, '#5fe3d0');
          for (const t of this.thieves) {
            if (Math.hypot(t.x - s.to.x, t.z - s.to.z) < s.splash) this.damage(t, s.dmg);
          }
        }
      }
      if (s.done && s.mesh) this.scene.remove(s.mesh);
    }
    this.shots = this.shots.filter(s => !s.done);
  }

  popCan() {
    const lid = this.world.canLid;
    if (lid) { lid.userData.pop = 1; }
  }

  end(won) {
    this.over = true;
    startMusic(false);
    won ? sfx.win() : sfx.lose();
    this.ui.showEnd(won, this.vaultCount, this.lost);
  }

  // ---------------- Animation (runs even when paused for idle life) ----------------
  animate(dt, time) {
    const pd = this.paused || this.over ? 0 : dt * this.speed;
    for (const t of this.thieves) {
      const m = t.mesh, u = m.userData;
      const p = this.path.at(t.s);
      const face = Math.atan2(p.dx * t.dir, p.dz * t.dir);
      m.rotation.y += ((face - m.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 10);
      t.phase += pd * (t.frozen > 0 ? 0 : 12 * (t.slow > 0 ? t.slowF : 1));
      const bob = Math.abs(Math.sin(t.phase)) * 0.12;
      if (t.alarm > 0) { t.alarm -= pd; if (!t.hop) t.hop = 0.6; }
      t.hop = Math.max(0, (t.hop || 0) - pd);
      const hopY = t.hop > 0 ? Math.sin((t.hop / 0.6) * Math.PI) * 1.2 : 0;
      m.position.set(t.x, bob + hopY, t.z);
      u.body.rotation.z = Math.sin(t.phase) * 0.12;
      if (u.feet) u.feet.forEach(f => (f.position.z = 0.05 + Math.sin(t.phase + (f.userData.side > 0 ? 0 : Math.PI)) * 0.15));
      if (u.tail) u.tail.rotation.z = Math.sin(t.phase * 0.5) * 0.4;
      t.hurt = Math.max(0, (t.hurt || 0) - dt);
      u.body.scale.setScalar(t.hurt > 0 ? 1.15 : 1);
      // carried shards above head
      while (t.carryG.children.length < t.carrying) {
        const c = M.crystal(['#ff9ec7', '#b38cff', '#7fead8'][t.carryG.children.length % 3], 0.35, 0.13, 1.2);
        c.position.x = (t.carryG.children.length - (t.carrying - 1) / 2) * 0.3;
        t.carryG.add(c);
      }
      t.carryG.children.forEach((c, i) => { c.rotation.y = time * 3 + i; c.position.y = Math.sin(time * 6 + i) * 0.06; });
      const f = Math.max(0.01, t.hp / t.maxHp);
      t.hpFg.scale.x = f; t.hpFg.center.x = 0.5 / f; // keep left edge pinned to the background bar
      t.hpFg.material.color.set(t.hp / t.maxHp > 0.5 ? '#7dff9a' : t.hp / t.maxHp > 0.25 ? '#ffd36b' : '#ff6a6a');
      if (t.ice) { t.ice.visible = t.frozen > 0; }
    }

    // Petra
    const pt = this.petra, u = pt.userData;
    const d = this.petraTarget.clone().sub(pt.position); d.y = 0;
    const moving = d.length() > 0.1;
    if (moving) {
      const step = Math.min(d.length(), dt * 4.5);
      pt.position.add(d.normalize().multiplyScalar(step));
      pt.rotation.y = Math.atan2(d.x, d.z);
    }
    const ph = time * (moving ? 12 : 2);
    u.legs[0].rotation.x = moving ? Math.sin(ph) * 0.6 : 0;
    u.legs[1].rotation.x = moving ? -Math.sin(ph) * 0.6 : 0;
    this.petraCast = Math.max(0, this.petraCast - dt);
    const up = this.petraCast > 0 ? Math.sin((this.petraCast / 0.8) * Math.PI) : 0;
    u.arms[0].rotation.z = -0.15 - up * 2.6 + (moving ? 0 : Math.sin(time * 2) * 0.05);
    u.arms[1].rotation.z = 0.15 + up * 2.6;
    u.arms[0].rotation.x = moving ? -Math.sin(ph) * 0.5 : 0;
    u.arms[1].rotation.x = moving ? Math.sin(ph) * 0.5 : 0;
    u.orb.position.set(Math.cos(time * 1.5) * 0.55, 1.75 + Math.sin(time * 3) * 0.1 + up * 0.6, Math.sin(time * 1.5) * 0.55);
    u.orb.rotation.y = time * 3;
    pt.position.y = moving ? Math.abs(Math.sin(ph)) * 0.06 : 0;

    // Pads glow when placing
    const sel = this.selected >= 0 ? this.satchel[this.selected] : null;
    for (const p of this.world.pads) {
      const m = p.ring.material;
      if (sel && !p.tower) {
        m.color.set(C.SEEDS[sel.seed].color);
        m.opacity = 0.45 + Math.sin(time * 6) * 0.3;
      } else { m.color.set('#ffffff'); m.opacity = p.tower ? 0 : 0.4; }
    }
    // Range ring
    if (this.focusTower && this.towers.includes(this.focusTower)) {
      const tw = this.focusTower, def = C.SEEDS[tw.seed];
      const r = def.range + C.LEVEL_RANGE[tw.level - 1];
      this.rangeRing.visible = true;
      this.rangeRing.position.set(tw.x, 0.3, tw.z);
      this.rangeRing.scale.setScalar(r);
      this.rangeRing.material.color.set(def.color);
    } else this.rangeRing.visible = false;
    this.burstRing.visible = this.burstArmed;
    if (this.burstArmed) {
      this.burstRing.scale.setScalar(C.BURST_RADIUS * (1 + Math.sin(time * 6) * 0.05));
      this.burstRing.position.set(this.hoverX ?? 0, 0.3, this.hoverZ ?? 0);
    }
    // Trash-can lid pops when a thief climbs out
    const lid = this.world.canLid;
    lid.userData.pop = Math.max(0, (lid.userData.pop || 0) - dt * 2.5);
    lid.position.y = 0.74 + Math.sin(lid.userData.pop * Math.PI) * 0.7;
    lid.rotation.z = lid.userData.pop * 0.8;
    // Vault shimmer
    this.world.shardMeshes.forEach((m, i) => { if (m.visible) m.material.emissiveIntensity = 0.6 + Math.sin(time * 2 + i) * 0.25; });
    this.fx.update(dt);
  }
}

// ---------------- Effects ----------------
class FX {
  constructor(scene) {
    this.scene = scene;
    this.parts = [];
    this.temp = [];
    this.glowTex = tex('glow');
    this.ringTex = tex('ring');
  }
  clear() {
    for (const p of [...this.parts, ...this.temp]) this.scene.remove(p.obj);
    this.parts = []; this.temp = [];
  }
  sprite(color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(size);
    this.scene.add(s);
    return s;
  }
  sparkle(x, y, z, color, n = 8) {
    for (let i = 0; i < n; i++) {
      if (this.parts.length > 260) break;
      const s = this.sprite(color, 0.35 + Math.random() * 0.3);
      s.position.set(x, y, z);
      this.parts.push({ obj: s, vx: (Math.random() - 0.5) * 4, vy: 1.5 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, life: 0.6 + Math.random() * 0.4, max: 1, g: 6 });
    }
  }
  puff(x, y, z) {
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#d8d0e8', transparent: true, opacity: 0.8, depthWrite: false }));
      s.scale.setScalar(0.8); s.position.set(x, y, z);
      this.scene.add(s);
      this.parts.push({ obj: s, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 3, life: 0.6, max: 0.6, g: -1, grow: 2 });
    }
    this.sparkle(x, y, z, '#ffd36b', 6);
  }
  shatter(x, z, color) {
    for (let i = 0; i < 10; i++) {
      const c = M.crystal(color, 0.15, 0.08, 1);
      c.position.set(x, 0.3, z);
      this.scene.add(c);
      this.parts.push({ obj: c, vx: (Math.random() - 0.5) * 6, vy: 3 + Math.random() * 3, vz: (Math.random() - 0.5) * 6, life: 0.7, max: 0.7, g: 14, spin: true });
    }
    this.ring(x, z, color, 3.6, 0.35);
  }
  ring(x, z, color, size, dur = 0.5, opacity = 0.9) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.ringTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.25, z);
    this.scene.add(m);
    this.temp.push({ obj: m, life: dur, max: dur, size, op: opacity });
  }
  dart(color) {
    const m = M.crystal(color, 0.3, 0.07, 1.4);
    m.geometry = m.geometry.clone();
    m.geometry.rotateX(Math.PI / 2);
    this.scene.add(m);
    return m;
  }
  geode(color) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), M.crystalMat(color, 0.9));
    m.castShadow = true;
    this.scene.add(m);
    return m;
  }
  beam(a, b, color) {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, linewidth: 2 }));
    this.scene.add(l);
    this.temp.push({ obj: l, life: 0.14, max: 0.14, line: true });
    const s = this.sprite(color, 1.2); s.position.copy(b);
    this.temp.push({ obj: s, life: 0.2, max: 0.2, fade: true });
  }
  spikes(x, z, r) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r;
      const c = M.crystal(Math.random() < 0.5 ? '#7fead8' : '#c4fff6', 0.6 + Math.random() * 0.8, 0.14 + Math.random() * 0.08, 1);
      c.position.set(x + Math.cos(a) * d, -1.2, z + Math.sin(a) * d);
      c.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
      this.scene.add(c);
      this.temp.push({ obj: c, life: 1.6, max: 1.6, rise: true });
    }
  }
  encase(t) {
    if (!t.ice) {
      const ice = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), new THREE.MeshStandardMaterial({
        color: '#c4fff6', emissive: '#5fe3d0', emissiveIntensity: 0.4, transparent: true, opacity: 0.55, roughness: 0.1, flatShading: true }));
      ice.position.y = 0.7; ice.scale.set(1, 1.3, 1);
      t.mesh.add(ice);
      t.ice = ice;
    }
    t.ice.visible = true;
  }
  update(dt) {
    for (const p of this.parts) {
      p.life -= dt;
      p.vy -= p.g * dt;
      p.obj.position.x += p.vx * dt; p.obj.position.y += p.vy * dt; p.obj.position.z += p.vz * dt;
      if (p.obj.position.y < 0.05) { p.obj.position.y = 0.05; p.vy *= -0.3; }
      const k = Math.max(0, p.life / p.max);
      if (p.obj.material) p.obj.material.opacity = k;
      if (p.grow) p.obj.scale.setScalar(0.8 + (1 - k) * p.grow);
      if (p.spin) { p.obj.rotation.x += dt * 10; p.obj.rotation.z += dt * 7; }
      if (p.life <= 0) this.scene.remove(p.obj);
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const p of this.temp) {
      p.life -= dt;
      const k = Math.max(0, p.life / p.max);
      if (p.size) { p.obj.scale.setScalar(p.size * (1.15 - k * 0.6)); p.obj.material.opacity = k * p.op; }
      if (p.line || p.fade) p.obj.material.opacity = k;
      if (p.rise) {
        const age = p.max - p.life;
        p.obj.position.y = age < 0.15 ? -1.2 + (age / 0.15) * 1.2 : age > 1.2 ? -(age - 1.2) * 3 : 0;
      }
      if (p.life <= 0) this.scene.remove(p.obj);
    }
    this.temp = this.temp.filter(p => p.life > 0);
  }
}
