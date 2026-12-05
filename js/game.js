import * as THREE from 'three';
import * as C from './config.js';
import { buildWorld } from './world.js';
import { generateLayout } from './levelgen.js';
import { LEVELS, makeWaves } from './levels.js';
import { Life } from './critters.js';
import * as M from './models.js';
import { tex } from './textures.js';
import { sfx, startMusic } from './audio.js';
import { UI } from './ui.js';

const _v = new THREE.Vector3();
const PETRA_QUIPS = ['Hey! Those are mine!', 'Put that DOWN.', 'Not my shards!', 'Seriously?!', 'Drop it, bandit!'];
const RACCOON_QUIPS = ['Yoink!', 'Mine now!', 'Hehehe!', 'Shiny!!', 'Gotta go fast!', 'For the bins!'];
const pickOne = (a) => a[(Math.random() * a.length) | 0];

const LAMP_LIT = new THREE.Color('#ffd29a');   // lamplight tints each part by its own colour, so masks stay dark

export class Game {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.world = null;
    this.difficulty = 0;   // index into C.DIFFICULTY, set before loadLevel
    this.night = 0;
    this.fx = new FX(scene);
    this.ui = new UI(this);
    this.petra = M.petra();
    this.petra.rotation.order = 'YXZ'; // so she can lean into flight
    this.petra.scale.setScalar(1.6);
    scene.add(this.petra);
    // shards she is carrying home, held above her head
    this.petraBag = new THREE.Group(); this.petraBag.position.y = 2.25; this.petra.add(this.petraBag);
    // pulsing star over her head when a power is ready to use
    this.petraReady = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: '#ffd36b', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.petraReady.position.y = 2.5; this.petra.add(this.petraReady);
    // soft aura while she flies, so she's easy to spot over the city
    this.petraAura = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: '#7fead8', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.petraAura.position.y = 0.9; this.petraAura.scale.setScalar(2.6); this.petra.add(this.petraAura);
    this.petraTarget = new THREE.Vector3();
    this.petraCast = 0;
    this.petraAlt = 0;
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.visible = false;
    scene.add(this.rangeRing);
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#7fead8', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.aimRing.rotation.x = -Math.PI / 2; this.aimRing.visible = false;
    scene.add(this.aimRing);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.loadLevel(0, 1);
  }

  // Build (or rebuild) a level's map from its seed. Same seed → same map.
  loadLevel(levelIdx, seed) {
    if (this.world) {
      this.reset(true);
      this.scene.remove(this.world.root);
      this.world.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    this.levelIdx = levelIdx; this.seed = seed;
    this.level = LEVELS[levelIdx];
    this.layout = generateLayout(levelIdx, seed);
    this.world = buildWorld(this.scene, this.layout, this.level.id);
    this.life = new Life(this.world, this.level.id, seed);
    this.path = this.world.path;
    this.waves = makeWaves(levelIdx, this.diff);
    this.reset();
  }

  reset(quiet = false) {
    for (const t of this.thieves ?? []) this.scene.remove(t.mesh);
    for (const s of this.loose ?? []) this.scene.remove(s.mesh);
    for (const c of [...(this.petraBag?.children ?? [])]) this.petraBag.remove(c);
    for (const s of this.shots ?? []) if (s.mesh) this.scene.remove(s.mesh);
    for (const p of this.world.pads) if (p.tower) { this.world.root.remove(p.tower.mesh); p.tower = null; }
    for (const l of this.comboLinks ?? []) this.scene.remove(l.mesh);
    this.comboLinks = [];
    this.seenTypes = new Set();
    for (const pl of this.world.plots) { if (pl.plant) pl.group.remove(pl.plant); pl.plant = null; pl.seed = null; }
    this.fx.clear();
    this.thieves = []; this.loose = []; this.towers = []; this.shots = [];
    this.vaultCount = C.TOTAL_SHARDS; this.lost = 0;
    this.glimmer = Math.round(this.level.startGlimmer * this.diff.glimmer);
    this.movingPad = null;
    this.dayP = 0;
    for (const sp of this.world.spots) sp.mesh.visible = false;
    this.satchel = new Array(C.SATCHEL_SIZE).fill(null);
    this.selected = -1;
    this.waveIdx = -1; this.spawnQueue = []; this.waveActive = false;
    this.countdown = 40; this.firstPlaced = false;
    this.cd = Object.fromEntries(Object.keys(C.ABILITIES).map(k => [k, 0]));
    this.aiming = null; this.rushT = 0;
    this.petra.position.set(C.PETRA_HOME[0], 0, C.PETRA_HOME[1]);
    this.petra.rotation.set(0, Math.PI, 0);
    this.petraTarget.copy(this.petra.position);
    this.petraFetch = null; this.petraFlying = false; this.petraAlt = 0; this.petraTendT = 0;
    this.restKey = '';
    this.petraHinted = false;
    this.speed = 1; this.time = 0;
    this.over = false; this.paused = false;
    this.tutorial = 0;
    this.focusTower = null;
    if (quiet) return;
    this.updateVault();
    this.ui.refresh();
    this.ui.toast(this.levelIdx === 0 ? 'Tap a garden plot to plant your first crystal seed.' : 'Before wave 1, you can move each stone pad once: tap a pad!', 6);
  }

  // How far through the level's day we are: morning before wave 1 → midnight at the boss wave.
  get dayTarget() { return this.waveIdx < 0 ? 0 : (this.waveIdx + 1) / this.waves.length; }
  seedLocked(k) { const s = C.SEEDS[k]; return !!s.unlock && this.levelIdx === 0 && this.waveIdx + 1 < s.unlock; }

  get emboldened() { return 1 + this.lost * C.EMBOLDEN_PER_SHARD * this.diff.embolden; }
  get diff() { return C.DIFFICULTY[this.difficulty] || C.DIFFICULTY[0]; }
  // Harder modes ramp up over the day: a little tougher in the morning, full strength by midnight,
  // so a new player isn't flattened in wave 2 but the late waves really test a defence.
  get diffHp() { const f = Math.max(0, this.waveIdx) / Math.max(1, this.waves.length - 1); return 1 + (this.diff.hp - 1) * (0.3 + 0.7 * f); }
  get carried() { return this.thieves.reduce((n, t) => n + t.carrying, 0); }
  get petraCarry() { return this.petraBag.children.length; }
  abilityLocked(k) { const a = C.ABILITIES[k]; return !!a.unlock && this.waveIdx + 1 < a.unlock; }
  abilityReady(k) { return !this.abilityLocked(k) && this.cd[k] <= 0; }
  get anyAbilityReady() { return Object.keys(C.ABILITIES).some(k => this.abilityReady(k)); }

  // ---------------- Input ----------------
  pick(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.root.children, true);
    let ground = null;
    this.raycaster.ray.intersectPlane(this.groundPlane, _v) && (ground = _v.clone());
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    for (const h of hits) {
      if (!shown(h.object)) continue;
      let o = h.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o) return { ...o.userData.pick, ground, near: false };
    }
    // generous fallback: nearest plot/pad/tower to ground point
    if (ground) {
      let best = null, bd = 1.4;
      this.world.plots.forEach((p, i) => { const d = Math.hypot(p.x - ground.x, p.z - ground.z); if (d < bd) { bd = d; best = { kind: 'plot', index: i }; } });
      this.world.pads.forEach((p, i) => { const d = Math.hypot(p.x - ground.x, p.z - ground.z); if (d < bd) { bd = d; best = { kind: 'pad', index: i }; } });
      if (this.movingPad !== null) this.world.spots.forEach((p, i) => { const d = Math.hypot(p.x - ground.x, p.z - ground.z); if (p.mesh.visible && d < bd) { bd = d; best = { kind: 'spot', index: i }; } });
      if (best) return { ...best, ground };
    }
    return { kind: 'ground', ground };
  }

  // Is a screen point on (or near) Crystal Girl? Screen-space, so she stays easy to tap while flying.
  petraDist(x, y) {
    _v.copy(this.petra.position); _v.y += 1.2 * this.petra.scale.y;
    _v.project(this.camera);
    return Math.hypot((_v.x + 1) / 2 * innerWidth - x, (1 - _v.y) / 2 * innerHeight - y);
  }
  hitsPetra(x, y) { return this.petraDist(x, y) < Math.max(40, innerHeight * 0.045); }

  tap(x, y) {
    if (this.over || this.paused) return;
    // Aiming a power: tapping Petra cancels, anywhere else throws it there.
    if (this.aiming) {
      if (this.hitsPetra(x, y)) { this.aiming = null; this.ui.toast('Cancelled.', 1.2); return; }
      const hit = this.pick(x, y);
      if (hit.ground) this.throwFreeze(hit.ground.x, hit.ground.z);
      return;
    }
    // Moving a pad: tap a glowing spot to put it there; anything else cancels.
    if (this.movingPad !== null) {
      const hit = this.pick(x, y);
      if (hit.kind === 'spot') this.movePad(this.movingPad, hit.index);
      else { this.cancelMove(); this.ui.toast('Pad stays put.', 1.2); }
      return;
    }
    // Any open menu: a tap outside it just closes it.
    if (this.ui.sheetKind) { this.ui.closeSheet(); return; }
    // Direct hits on plots/pads win over Petra's generous tap zone; she wins over near-misses.
    const hit = this.pick(x, y);
    const pd = this.petraDist(x, y);
    const onPlot = hit.kind === 'plot' && hit.near === false;   // the garden always wins: Petra stands near it a lot
    if (!onPlot && (pd < 22 || (hit.near !== false && this.hitsPetra(x, y)))) return this.openPetra();
    if (hit.kind === 'plot') return this.tapPlot(hit.index);
    if (hit.kind === 'pad') {
      const pad = this.world.pads[hit.index];
      if (pad.tower) return this.openTower(pad.tower);
      return this.tapPad(hit.index);
    }
    if (this.selected >= 0) { this.selected = -1; this.ui.refresh(); }
  }

  openPetra() {
    if (this.selected >= 0) { this.selected = -1; this.ui.refresh(); }
    this.petraHinted = true;
    this.ui.openPetra();
  }

  tapPlot(i) {
    const plot = this.world.plots[i];
    this.walkPetra(plot.x - 1.4, plot.z + 0.6);
    this.petraTendT = 1.4;   // tend for a moment, then step aside (see restSpot)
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

  // ---------------- Moving pads (once each, before wave 1) ----------------
  get canMovePads() { return this.waveIdx < 0 && !this.waveActive; }
  startMove(i) {
    const pad = this.world.pads[i];
    if (!this.canMovePads || pad.moved) { sfx.deny(); return; }
    this.ui.closeSheet();
    this.selected = -1;
    this.movingPad = i;
    this.showSpots();
    this.ui.toast('Tap a glowing spot to move the pad there.', 3);
    this.ui.refresh();
  }
  showSpots() {
    const pads = this.world.pads;
    for (const sp of this.world.spots) {
      sp.mesh.visible = this.movingPad !== null && pads.every((p, j) => j === this.movingPad || Math.hypot(p.x - sp.x, p.z - sp.z) >= 3.2);
    }
  }
  cancelMove() {
    this.movingPad = null;
    this.showSpots();
  }
  movePad(i, spotIdx) {
    const pad = this.world.pads[i], sp = this.world.spots[spotIdx];
    const nx = sp.x, nz = sp.z;
    // swap: the pad's old place becomes a free spot
    sp.x = pad.x; sp.z = pad.z; sp.mesh.position.set(sp.x, 0.12, sp.z);
    this.fx.puff(pad.x, 0.4, pad.z);
    pad.x = nx; pad.z = nz; pad.moved = true; pad.drop = 1;
    pad.group.position.set(nx, 0, nz);
    if (pad.tower) { const t = pad.tower; t.x = nx; t.z = nz; t.mesh.position.set(nx, 0.2, nz); }
    this.movingPad = null;
    this.showSpots();
    this.recomputeCombos(pad.tower || undefined);
    sfx.place();
    this.fx.ring(nx, nz, '#7fead8', 3);
    this.fx.sparkle(nx, 0.6, nz, '#c4fff6', 14);
    this.ui.toast('Moved! (Each pad can move once, before wave 1.)', 2.5);
    this.ui.refresh();
  }

  tapPad(i) {
    if (this.selected < 0 && this.canMovePads) return this.ui.openPad(i);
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
    this.recomputeCombos(tower);
    this.fx.ring(pad.x, pad.z, C.SEEDS[seed].color, 2.2);
    this.fx.sparkle(pad.x, 1, pad.z, C.SEEDS[seed].glow, 18);
    this.castPetra();
    if (!this.firstPlaced) {
      this.firstPlaced = true;
      this.countdown = Math.min(this.countdown, 14);
      this.ui.toast('Nice! Plant more, or tap "Send wave" when ready.', 5);
      this.tutorial = 4;
      if (this.levelIdx === 0) setTimeout(() => { if (this.canMovePads && !this.over) this.ui.toast('Tip: before wave 1, tap an empty stone pad to move it.', 4); }, 5500);
    }
  }

  // ---------------- Crystal combos ----------------
  // Which combos would a crystal of `seed` make at (x, z)? (used for placement hints)
  combosAt(seed, x, z, except) {
    const out = new Set();
    for (const o of this.towers) {
      if (o === except || Math.hypot(o.x - x, o.z - z) > C.COMBO_RANGE) continue;
      const k = C.comboFor(seed, o.seed);
      if (k) out.add(k);
    }
    return out;
  }

  recomputeCombos(placed) {
    const before = placed ? new Set() : null;
    for (const tw of this.towers) tw.combos = new Set();
    for (const l of this.comboLinks) this.scene.remove(l.mesh);
    this.comboLinks = [];
    for (let i = 0; i < this.towers.length; i++) {
      for (let j = i + 1; j < this.towers.length; j++) {
        const a = this.towers[i], b = this.towers[j];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d > C.COMBO_RANGE) continue;
        const k = C.comboFor(a.seed, b.seed);
        if (!k) continue;
        a.combos.add(k); b.combos.add(k);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, d),
          new THREE.MeshBasicMaterial({ color: C.COMBOS[k].color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
        mesh.position.set((a.x + b.x) / 2, 0.32, (a.z + b.z) / 2);
        mesh.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        this.scene.add(mesh);
        this.comboLinks.push({ mesh, a, b, k, isNew: placed && (a === placed || b === placed) });
      }
    }
    // Celebrate links the new crystal just made.
    if (placed) {
      const fresh = [...new Set(this.comboLinks.filter(l => l.isNew).map(l => l.k))];
      fresh.forEach((k, i) => setTimeout(() => {
        const c = C.COMBOS[k];
        this.ui.floater(placed.x, 3 + i * 0.6, placed.z, `Combo! ${c.name}`, c.color);
        sfx.upgrade();
      }, 250 + i * 450));
      if (fresh.length && !this.comboHinted) {
        this.comboHinted = true;
        this.ui.toast(`Crystal combo: ${C.COMBOS[fresh[0]].name}! ${C.COMBOS[fresh[0]].desc}`, 5);
      }
      for (const l of this.comboLinks) if (l.isNew) { l.flash = 1; this.fx.ring(l.a.x, l.a.z, C.COMBOS[l.k].color, 3); }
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
    this.recomputeCombos();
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
    this.aiming = null;
    this.focusTower = null;
    this.ui.closeSheet();
    sfx.click();
    this.ui.refresh();
  }

  // ---------------- Crystal Girl's powers ----------------
  useAbility(k) {
    if (!this.abilityReady(k)) { sfx.deny(); return; }
    this.ui.closeSheet();
    this.selected = -1;
    if (k === 'freeze') {
      this.aiming = 'freeze';
      this.ui.toast('Tap where Crystal Girl should throw the Freeze Bomb!', 3);
      this.ui.refresh();
      return;
    }
    this.cd[k] = C.ABILITIES[k].cd;
    this.castPetra();
    if (k === 'song') {
      sfx.boost();
      let n = 0;
      for (const plot of this.world.plots) {
        if (!plot.seed || plot.t >= 1) continue;
        plot.t = Math.min(1, plot.t + C.ABILITIES.song.grow); plot.hum = 0.6; n++;
        this.fx.sparkle(plot.x, 1, plot.z, C.SEEDS[plot.seed].glow, 14);
        this.ui.floater(plot.x, 1.8, plot.z, '♪', '#ffd0e6');
      }
      this.ui.floater(this.petra.position.x, 3.2, this.petra.position.z, n ? 'La la laaa ♪' : '♪ (nothing planted!)', '#ffd0e6');
    } else if (k === 'rush') {
      sfx.upgrade();
      this.rushT = C.ABILITIES.rush.dur;
      for (const tw of this.towers) { tw.pop = 1; this.fx.ring(tw.x, tw.z, '#ffd36b', 3, 0.6); }
      this.ui.banner('Crystal Rush!', 'Towers shoot twice as fast');
    }
    this.ui.refresh();
  }

  // Petra lobs a bomb from wherever she is; it freezes on landing.
  throwFreeze(x, z) {
    this.aiming = null;
    this.cd.freeze = C.ABILITIES.freeze.cd;
    this.castPetra();
    sfx.shoot('geode');
    const from = this.petra.position.clone(); from.y += 2;
    const dist = Math.hypot(x - from.x, z - from.z);
    this.petra.rotation.y = Math.atan2(x - from.x, z - from.z);
    this.shots.push({ kind: 'bomb', from, to: new THREE.Vector3(x, 0.2, z), t: 0, dur: 0.35 + dist * 0.025, mesh: this.fx.geode('#c4fff6') });
    this.ui.refresh();
  }

  freezeAt(x, z) {
    const a = C.ABILITIES.freeze;
    sfx.burst();
    this.fx.ring(x, z, '#7fead8', a.radius * 2.2);
    this.fx.spikes(x, z, a.radius);
    let n = 0;
    for (const t of this.thieves) {
      if (Math.hypot(t.x - x, t.z - z) < a.radius) {
        t.frozen = a.freeze; n++;
        this.damage(t, a.dmg);
        this.fx.encase(t);
      }
    }
    if (n >= 4) this.ui.floater(x, 1.5, z, `Frozen ×${n}!`, '#7fead8');
  }

  walkPetra(x, z) { this.petraTarget.set(x, 0, z); }
  blocked(x, y, z) {
    _v.set(x, y, z).sub(this.camera.position); const far = _v.length(); _v.divideScalar(far);
    this.raycaster.set(this.camera.position, _v); this.raycaster.far = far - 0.3;
    const vis = this.world.scenery.filter(o => o.visible);
    const hit = this.raycaster.intersectObjects(vis, true).length > 0;
    this.raycaster.far = Infinity;
    return hit;
  }
  camKey() { const p = this.camera.position; return `${p.x.toFixed(1)},${p.z.toFixed(1)},${innerWidth}x${innerHeight}`; }
  goRest() { const [x, z] = this.restSpot(); this.petraTendT = 0; this.restKey = this.camKey(); this.petraTarget.set(x, 0, z); }

  // Where Petra waits: near the garden, but where her whole body (feet to head, on screen)
  // covers no garden plot and not the vault, and stays clear of the HUD. Depends on the camera,
  // so it is recomputed when the view changes (portrait vs landscape look at the garden differently).
  restSpot() {
    const cam = this.camera; cam.updateMatrixWorld();
    this.world.root.updateMatrixWorld(true);
    const W = innerWidth, H = innerHeight;
    const scr = (x, y, z) => { _v.set(x, y, z).project(cam); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H]; };
    const box = (pts) => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
    const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const keepOut = [];
    for (const p of this.world.plots) { const r = 1.3; keepOut.push(box([scr(p.x - r, 0, p.z - r), scr(p.x + r, 0, p.z - r), scr(p.x - r, 0, p.z + r), scr(p.x + r, 0, p.z + r), scr(p.x, 1.2, p.z)])); }
    const [vx, vz] = C.VAULT_POS; keepOut.push(box([scr(vx - 1.7, 0, vz - 1.7), scr(vx + 1.7, 0, vz + 1.7), scr(vx - 1.7, 0, vz + 1.7), scr(vx + 1.7, 0, vz - 1.7), scr(vx, 1.6, vz)]));
    const gx = C.PLOTS.reduce((a, p) => a + p[0], 0) / C.PLOTS.length, gz = C.PLOTS.reduce((a, p) => a + p[1], 0) / C.PLOTS.length;
    let best = C.PETRA_HOME, bestScore = Infinity;
    for (let ring = 3.2; ring <= 7.2; ring += 1) for (let a = 0; a < 24; a++) {
      const x = gx + Math.cos(a / 24 * Math.PI * 2) * ring, z = gz + Math.sin(a / 24 * Math.PI * 2) * ring;
      if (Math.abs(x) > 11.5 || z < -18.2 || z > -5.4) continue;   // stay inside the hedge (garden edge z = -4.6)
      if (this.world.pads.some(p => Math.hypot(p.x - x, p.z - z) < 1.6)) continue;
      const h = 1.6 * 1.75, w = 0.55 * 1.6;
      const me = box([scr(x - w, 0, z), scr(x + w, 0, z), scr(x, h, z), scr(x, 0, z - w), scr(x, 0, z + w), scr(x - w, h, z), scr(x + w, h, z)]);
      const pad = 8;
      if (me[0] < pad || me[2] > W - pad || me[1] < 70 || me[3] > H - 170) continue;
      if (keepOut.some(k => hit(me, [k[0] - pad, k[1] - pad, k[2] + pad, k[3] + pad]))) continue;
      // and nothing (trees, houses) between the camera and her
      if ([0.6, 1.6, 2.4].some(y => this.blocked(x, y, z))) continue;
      const score = Math.hypot(x - gx, z - gz) + Math.hypot(x - vx, z - vz) * 0.3;
      if (score < bestScore) { bestScore = score; best = [x, z]; }
    }
    return best;
  }
  castPetra() { this.petraCast = 0.8; }

  // ---------------- Waves ----------------
  sendWave() {
    if (this.waveActive || this.over || this.waveIdx >= this.waves.length - 1) return;
    if (this.countdown > 1 && this.waveIdx >= 0) {
      const bonus = Math.floor(this.countdown) * C.EARLY_CALL_BONUS;
      if (bonus > 0) { this.glimmer += bonus; this.ui.floater(-8, 2, 17, `+${bonus} early!`); }
    }
    this.waveIdx++;
    this.life.panic(this.ui);
    this.waveActive = true;
    if (this.movingPad !== null) this.cancelMove();
    const w = this.waves[this.waveIdx];
    this.spawnQueue = [];
    for (const [type] of w.groups) this.seenTypes.add(type);
    for (const [type, count, gap, delay] of w.groups) {
      for (let k = 0; k < count; k++) this.spawnQueue.push({ type, at: this.time + delay + k * gap });
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    sfx.wave();
    startMusic(true);
    this.ui.banner(w.boss ? 'Boss wave!' : `Wave ${this.waveIdx + 1}`, w.hint || '');
    this.ui.closeSheet();
    this.ui.refresh();
  }

  spawn(type, s = 0, dir = 1) {
    const def = C.THIEVES[type];
    const mesh = M.raccoon(def.model || type);
    mesh.scale.setScalar(def.scale);
    const hpScale = (1 + Math.max(0, this.waveIdx) * C.WAVE_HP_GROWTH) * this.level.hpMul * this.diffHp * this.emboldened;
    const hpBg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#1b1320', depthTest: false }));
    hpBg.scale.set(1, 0.12, 1);
    const hpFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#7dff9a', depthTest: false }));
    hpFg.center.set(0, 0.5); hpFg.scale.set(1, 0.12, 1);
    hpBg.renderOrder = 10; hpFg.renderOrder = 11;
    const bar = new THREE.Group(); bar.add(hpBg, hpFg);
    const tall = type === 'stack' ? 0.9 : 0; // the trench coat stands taller
    bar.position.y = 1.55 + tall; bar.visible = false;
    mesh.add(bar);
    const carryG = new THREE.Group(); carryG.position.y = 1.7 + tall; mesh.add(carryG);
    if (this.lost > 0) {
      // emboldened gang members glow red-eyed
      mesh.traverse(o => { if (o.isMesh && o.material.emissive && o.material.color.getHexString() === 'ffffff') o.material = M.mat('#ff6a6a', { emissive: '#ff3030', emissiveIntensity: 1 }); });
    }
    // Own copies of the fur materials so street lamps can light each raccoon separately at night.
    const litMats = [];
    mesh.traverse(o => {
      if (!o.isMesh || !o.material.isMeshStandardMaterial || o.material.emissive.getHex() !== 0) return;   // leave glowing bits (eyes) alone
      o.material = o.material.clone(); o.material.emissive.copy(o.material.color).multiply(LAMP_LIT); o.material.emissiveIntensity = 0; litMats.push(o.material);
    });
    const t = {
      type, def, mesh, bar, hpFg, carryG, litMats, lit: 0,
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
    const reward = Math.max(1, Math.round(t.def.reward * this.diff.glimmer));
    this.glimmer += reward;
    this.ui.floater(t.x, 1.6, t.z, `+${reward}✦`);
    for (let k = 0; k < t.carrying; k++) this.dropShard(t.s - k * 0.4);
    t.carrying = 0;
    // Some thieves burst into smaller, more numerous thieves (DEC-010).
    if (t.def.splits) {
      const [type, n] = t.def.splits;
      sfx.bossSack();
      this.ui.floater(t.x, 2.6, t.z, t.type === 'stack' ? 'The coat falls open!' : 'It split!', '#ffd36b');
      for (let k = 0; k < n; k++) {
        const c = this.spawn(type, Math.min(this.path.length - 0.5, Math.max(0, t.s + (k - (n - 1) / 2) * 0.7)), 1);
        c.hop = 0.45 + k * 0.08;
      }
    }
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
    this.loose.push({ s, x: p.x, z: p.z, mesh, claimed: false, t: Math.random() * 3 });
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
    // the day moves on with the waves (smoothly, so the sun visibly travels)
    this.dayP += (this.dayTarget - this.dayP) * Math.min(1, dt * 0.08);
    const L = this.path.length;

    // Countdown & spawns
    if (!this.waveActive && this.waveIdx < this.waves.length - 1) {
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
      const v = t.def.speed * this.diff.speed * slowF * (1 + (this.emboldened - 1) * 0.35);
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

    // Dropped shards wait on the road; Crystal Girl flies out to fetch them.
    for (const sh of this.loose) {
      sh.t += dt;
      sh.mesh.position.set(sh.x, 0.35 + Math.abs(Math.sin(sh.t * 4)) * 0.2, sh.z);
      sh.mesh.rotation.y += dt * 3;
    }
    this.updatePetra(dt);
    this.loose = this.loose.filter(s => !s.claimed);

    // Towers
    this.rushT = Math.max(0, this.rushT - dt);
    for (const tw of this.towers) this.updateTower(tw, dt);
    this.updateShots(dt);

    // Power cooldowns
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (!this.petraHinted && this.waveIdx >= 0 && this.anyAbilityReady && this.thieves.length > 2) {
      this.petraHinted = true;
      this.ui.toast('Tip: tap Crystal Girl to use her powers!', 4);
    }

    // Wave end / win / lose
    if (this.vaultCount + this.loose.length + this.carried + this.petraCarry === 0) return this.end(false);
    if (this.waveActive && !this.spawnQueue.length && !this.thieves.length && !this.loose.length && !this.petraCarry) {
      this.waveActive = false;
      const bonus = Math.round((12 + (this.waveIdx + 1) * 3) * this.diff.glimmer);
      this.glimmer += bonus;
      if (this.waveIdx >= this.waves.length - 1) return this.end(true);
      this.countdown = C.WAVE_GAP;
      startMusic(false);
      this.ui.banner('Wave cleared!', `+${bonus}✦ glimmer`);
      this.life.calm();
      if (this.waveIdx === 2 && this.levelIdx === 0) setTimeout(() => this.ui.toast('Citrine seeds unlock next wave!', 3), 1600);
      if (this.waveIdx === this.waves.length - 2) setTimeout(() => this.ui.toast('Midnight is coming… and so is the Big Bandit.', 3.5), 1600);
      this.ui.refresh();
    }
    this.ui.tick();
  }

  updatePetra(dt) {
    const P = this.petra.position;
    // Pick the nearest dropped shard nobody has claimed yet.
    if (this.petraFetch?.claimed) this.petraFetch = null;
    if (!this.petraFetch && this.loose.length) {
      let bd = Infinity;
      for (const sh of this.loose) {
        if (sh.claimed) continue;
        const d = Math.hypot(sh.x - P.x, sh.z - P.z);
        if (d < bd) { bd = d; this.petraFetch = sh; }
      }
    }
    let gx, gz;
    if (this.petraFetch) { gx = this.petraFetch.x; gz = this.petraFetch.z; }
    else if (this.petraCarry) { gx = C.VAULT_POS[0] + 1.6; gz = C.VAULT_POS[1] + 1.2; }
    else { gx = this.petraTarget.x; gz = this.petraTarget.z; }
    this.petraFlying = !!(this.petraFetch || this.petraCarry);
    const dx = gx - P.x, dz = gz - P.z, d = Math.hypot(dx, dz);
    // After tending a plot she steps aside so the garden stays clear to tap.
    if (!this.petraFlying && this.petraTendT > 0 && d < 0.2 && (this.petraTendT -= dt) <= 0) this.goRest();
    if (!this.petraFlying && this.petraTendT <= 0 && this.restKey !== this.camKey()) this.goRest();
    this.petraMoving = d > 0.1;
    if (this.petraMoving) {
      const step = Math.min(d, dt * (this.petraFlying ? C.PETRA_FLY_SPEED : 4.5));
      P.x += dx / d * step; P.z += dz / d * step;
      this.petra.rotation.y = Math.atan2(dx, dz);
    }
    if (this.petraFetch && d < 0.6) {
      const sh = this.petraFetch;
      sh.claimed = true; this.petraFetch = null;
      this.scene.remove(sh.mesh);
      const c = M.crystal(['#ff9ec7', '#b38cff', '#7fead8'][this.petraCarry % 3], 0.35, 0.13, 1.2);
      c.position.x = (this.petraCarry % 3 - 1) * 0.28; c.position.y = Math.floor(this.petraCarry / 3) * 0.3;
      this.petraBag.add(c);
      sfx.ready();
      this.fx.sparkle(P.x, 1.6, P.z, '#ffffff', 10);
      if (Math.random() < 0.35) this.ui.floater(P.x, 3.2, P.z, pickOne(['Got it!', 'Mine, thanks!', 'Caught you!']), '#c4fff6');
    } else if (!this.petraFetch && this.petraCarry && d < 0.3) {
      this.vaultCount += this.petraCarry;
      this.ui.floater(P.x, 2.6, P.z, `+${this.petraCarry}◆ home!`, '#ff9ec7');
      for (const c of [...this.petraBag.children]) this.petraBag.remove(c);
      this.updateVault();
      sfx.returned();
      this.fx.sparkle(C.VAULT_POS[0], 1.2, C.VAULT_POS[1], '#ff9ec7', 18);
      this.goRest();
      this.ui.refresh();
    }
  }

  updateTower(tw, dt) {
    const def = C.SEEDS[tw.seed];
    const L = tw.level - 1;
    const has = (k) => tw.combos?.has(k);
    let range = def.range + C.LEVEL_RANGE[L];
    let dmg = def.dmg * C.LEVEL_MULT[L] * (tw.shiny ? 1.5 : 1);
    let rate = def.rate;
    if (tw.seed === 'rose' && has('warm')) { dmg *= 2.5; range += 0.6; }
    if (tw.seed === 'amethyst' && has('sunlit')) dmg *= 1.35;
    if ((tw.seed === 'amethyst' && has('twin')) || (tw.seed === 'geode' && has('rockslide'))) rate /= 1.25;
    tw.cd -= dt * (this.rushT > 0 ? 2 : 1);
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
      tw.cd = rate;
      if (any) { tw.flash = 0.4; this.fx.ring(tw.x, tw.z, def.color, range * 2, 0.5, 0.25); }
      return;
    }
    if (tw.cd > 0) return;
    const target = this.pickTarget(tw.x, tw.z, range);
    if (!target) return;
    tw.cd = rate;
    tw.flash = 1;
    sfx.shoot(tw.seed);
    const top = new THREE.Vector3(tw.x, 1.6 + tw.level * 0.45, tw.z);
    if (tw.seed === 'amethyst') {
      this.shots.push({ kind: 'dart', pos: top, target, dmg, thorny: has('thorny'), color: def.color, mesh: this.fx.dart(def.color) });
    } else if (tw.seed === 'geode') {
      // lead the target a bit
      const lead = this.path.at(target.s + target.dir * target.def.speed * this.diff.speed * 0.6);
      this.shots.push({ kind: 'geode', from: top.clone(), to: new THREE.Vector3(lead.x, 0.2, lead.z), t: 0, dur: 0.7, dmg, splash: (def.splash + L * 0.25) * (has('flare') ? 1.4 : 1), sticky: has('sticky'), mesh: this.fx.geode(def.color) });
    } else if (tw.seed === 'citrine') {
      let from = top, hitSet = new Set(), cur = target;
      for (let k = 0; k < def.chain + L + (has('sunlit') ? 1 : 0); k++) {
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
          if (!s.target.dead) { this.damage(s.target, s.dmg * (s.thorny && s.target.slow > 0 ? 1.4 : 1)); sfx.hit(); this.fx.sparkle(tgt.x, tgt.y, tgt.z, s.color, 4); }
          s.done = true;
        } else {
          s.pos.add(d.normalize().multiplyScalar(step));
          s.mesh.position.copy(s.pos);
          s.mesh.lookAt(tgt);
        }
      } else if (s.kind === 'bomb') {
        s.t += dt;
        const k = Math.min(1, s.t / s.dur);
        s.mesh.position.lerpVectors(s.from, s.to, k);
        s.mesh.position.y += Math.sin(k * Math.PI) * 3.2;
        s.mesh.rotation.x += dt * 10;
        if (Math.random() < 0.5) this.fx.sparkle(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, '#c4fff6', 1);
        if (k >= 1) { s.done = true; this.freezeAt(s.to.x, s.to.z); }
      } else if (s.kind === 'geode') {
        s.t += dt;
        const k = Math.min(1, s.t / s.dur);
        s.mesh.position.lerpVectors(s.from, s.to, k);
        s.mesh.position.y += Math.sin(k * Math.PI) * 2.6;
        s.mesh.rotation.x += dt * 8;
        if (k >= 1) {
          s.done = true;
          sfx.shatter();
          this.fx.shatter(s.to.x, s.to.z, s.sticky ? '#ffb0d8' : '#5fe3d0');
          for (const t of this.thieves) {
            if (Math.hypot(t.x - s.to.x, t.z - s.to.z) >= s.splash) continue;
            if (s.sticky) { t.slow = Math.max(t.slow, 1.6); t.slowF = Math.min(t.slow > 0 ? t.slowF : 1, 0.5); }
            this.damage(t, s.dmg);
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
    if (won) this.life.calm();   // everyone comes out to celebrate
    startMusic(false);
    won ? sfx.win() : sfx.lose();
    this.ui.showEnd(won, this.vaultCount, this.lost);
  }

  // ---------------- Animation (runs even when paused for idle life) ----------------
  animate(dt, time) {
    const pd = this.paused || this.over ? 0 : dt * this.speed;
    this.life.night = this.night;
    this.life.update(this.paused ? 0 : this.over ? dt : pd, this.thieves.filter(t => !t.dead));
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
      // practical light: brighter inside a lamp's or porch's pool of light, after dark
      if (this.night > 0.02) {
        let L = 0;
        for (const sp of this.world.lightSpots) { const d = Math.hypot(sp.x - t.x, sp.z - t.z); if (d < sp.r) L = Math.max(L, 1 - d / sp.r); }
        const want = this.night * Math.min(1, L * 1.6) * 0.75;
        t.lit += (want - t.lit) * Math.min(1, dt * 8);
      } else t.lit = 0;
      for (const lm of t.litMats) lm.emissiveIntensity = t.lit;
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
    const flying = this.petraFlying && !this.over;
    const moving = this.petraMoving && !flying && !this.paused && !this.over;
    this.petraAlt += ((flying ? 1.5 : 0) - this.petraAlt) * Math.min(1, dt * 4);
    pt.rotation.x += ((flying && this.petraMoving ? 0.55 : 0) - pt.rotation.x) * Math.min(1, dt * 6);
    const ph = time * (moving ? 12 : 2);
    u.legs[0].rotation.x = moving ? Math.sin(ph) * 0.6 : flying ? 0.5 : 0;
    u.legs[1].rotation.x = moving ? -Math.sin(ph) * 0.6 : flying ? 0.7 : 0;
    if (flying && Math.random() < dt * 20) this.fx.sparkle(pt.position.x, pt.position.y + 0.8, pt.position.z, '#c4fff6', 1);
    this.petraBag.children.forEach((c, i) => { c.rotation.y = time * 3 + i; });
    const ready = !this.over && this.waveIdx >= -1 && this.anyAbilityReady && !this.aiming;
    this.petraReady.visible = ready;
    this.petraAura.visible = this.petraAlt > 0.3;
    this.petraAura.material.opacity = Math.min(1, this.petraAlt / 1.5) * (0.6 + Math.sin(time * 8) * 0.2);
    if (ready) { const k = 0.5 + Math.sin(time * 5) * 0.5; this.petraReady.scale.setScalar(0.6 + k * 0.5); this.petraReady.material.opacity = 0.5 + k * 0.5; }
    this.petraCast = Math.max(0, this.petraCast - dt);
    const up = this.petraCast > 0 ? Math.sin((this.petraCast / 0.8) * Math.PI) : 0;
    u.arms[0].rotation.z = -0.15 - up * 2.6 + (moving ? 0 : Math.sin(time * 2) * 0.05);
    u.arms[1].rotation.z = 0.15 + up * 2.6;
    u.arms[0].rotation.x = moving ? -Math.sin(ph) * 0.5 : 0;
    u.arms[1].rotation.x = moving ? Math.sin(ph) * 0.5 : 0;
    u.orb.position.set(Math.cos(time * 1.5) * 0.55, 1.75 + Math.sin(time * 3) * 0.1 + up * 0.6, Math.sin(time * 1.5) * 0.55);
    u.orb.rotation.y = time * 3;
    pt.position.y = this.petraAlt + (flying ? Math.sin(time * 4) * 0.15 : moving ? Math.abs(Math.sin(ph)) * 0.06 : 0);

    // Pads glow when placing
    const sel = this.selected >= 0 ? this.satchel[this.selected] : null;
    for (const p of this.world.pads) {
      const m = p.ring.material;
      if (sel && !p.tower) {
        const combo = this.combosAt(sel.seed, p.x, p.z).size > 0;
        m.color.set(combo ? '#ffd36b' : C.SEEDS[sel.seed].color);
        m.opacity = combo ? 0.7 + Math.sin(time * 10) * 0.3 : 0.45 + Math.sin(time * 6) * 0.3;
        p.ring.scale.setScalar(combo ? 1.35 + Math.sin(time * 10) * 0.08 : 1);
      } else if (this.movingPad !== null && this.world.pads[this.movingPad] === p) {
        m.color.set('#ffd36b'); m.opacity = 0.7 + Math.sin(time * 10) * 0.3; p.ring.scale.setScalar(1.3);
      } else { m.color.set('#ffffff'); m.opacity = p.tower ? 0 : 0.4; p.ring.scale.setScalar(1); }
    }
    for (const l of this.comboLinks) {
      l.flash = Math.max(0, (l.flash || 0) - dt);
      l.mesh.material.opacity = 0.45 + Math.sin(time * 3 + l.a.x) * 0.2 + l.flash * 0.5;
      l.mesh.scale.x = 1 + l.flash * 2;
    }
    for (const p of this.world.pads) {
      if (!p.drop) continue;
      p.drop = Math.max(0, p.drop - dt * 2.5);
      p.group.position.y = Math.sin(p.drop * Math.PI) * 1.2;
    }
    for (const sp of this.world.spots) if (sp.mesh.visible) { const k = 0.5 + Math.sin(time * 6 + sp.x) * 0.5; sp.mesh.material.opacity = 0.5 + k * 0.5; sp.mesh.scale.setScalar(1 + k * 0.12); }
    this.world.weather.update(dt, time);
    // Range ring
    if (this.focusTower && this.towers.includes(this.focusTower)) {
      const tw = this.focusTower, def = C.SEEDS[tw.seed];
      const r = def.range + C.LEVEL_RANGE[tw.level - 1];
      this.rangeRing.visible = true;
      this.rangeRing.position.set(tw.x, 0.3, tw.z);
      this.rangeRing.scale.setScalar(r);
      this.rangeRing.material.color.set(def.color);
    } else this.rangeRing.visible = false;
    this.aimRing.visible = this.aiming === 'freeze' && this.hoverX !== undefined;
    if (this.aimRing.visible) {
      this.aimRing.scale.setScalar(C.ABILITIES.freeze.radius * (1 + Math.sin(time * 6) * 0.05));
      this.aimRing.position.set(this.hoverX, 0.3, this.hoverZ);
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
