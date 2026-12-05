// Life around the board (DEC-016): seasonal wild animals that wander and scatter from raccoons,
// and villagers who come out of their homes between waves and run back inside when a wave starts.
// Purely decorative: nothing here can be tapped or affects the game.
import * as THREE from 'three';
import { mat } from './models.js';
import { rng } from './util.js';

const pick = (r, a) => a[(r() * a.length) | 0];
const SKIN = ['#f1c7a5', '#d9956f', '#b87a52', '#8a5a3c', '#5e3d2a', '#ffd9c0'];
const HAIR = ['#2a1d18', '#6a3d2a', '#c48a3a', '#e8c070', '#3a2a40', '#b8502a', '#d8d0c8'];

// ---------- Villagers ----------
const OUTFIT = {
  spring: { tops: ['#ffb0d0', '#b8e0a0', '#fff0a0', '#a8d0ff', '#ffffff'], bottoms: ['#6a7ab8', '#8a6a4a', '#f4f0e8'], hats: ['sunhat', null, null] },
  summer: { tops: ['#ff6a8a', '#ffd34a', '#5fd0e0', '#ffffff', '#7fe08a'], bottoms: ['#3a5a9a', '#f4e0b0', '#ff9a6a'], hats: ['cap', 'sunhat', 'shades', null] },
  autumn: { tops: ['#c8742c', '#8a3a2a', '#e8c070', '#6a7a3a', '#5a4a7a'], bottoms: ['#3a3a4a', '#6a4a3a'], hats: ['witch', 'pumpkin', 'ghost', null, null, 'scarf'] },
  winter: { tops: ['#e03a4a', '#3a6ab8', '#2f8a5a', '#f0f0f0', '#8a5ad0'], bottoms: ['#2a2a3a', '#4a4a5a'], hats: ['beanie', 'beanie', 'beanieScarf'] },
};

function villagerModel(r, season) {
  const O = OUTFIT[season];
  const kid = r() < 0.4;
  const g = new THREE.Group();
  const skin = mat(pick(r, SKIN)), top = mat(pick(r, O.tops)), bottom = mat(pick(r, O.bottoms)), hairM = mat(pick(r, HAIR));
  const puffy = season === 'winter';
  const legs = [], arms = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.1, 0.42, 0); g.add(leg); legs.push(leg);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 2, 6), bottom); l.position.y = -0.2; leg.add(l);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.2), mat(puffy ? '#5a3a2a' : '#3a3340')); shoe.position.set(0, -0.38, 0.03); leg.add(shoe);
  }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(puffy ? 0.24 : 0.19, 0.3, 3, 8), top);
  body.position.y = 0.72; g.add(body);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * (puffy ? 0.29 : 0.25), 0.9, 0); g.add(arm); arms.push(arm);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.26, 2, 6), top); a.position.y = -0.17; arm.add(a);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), puffy ? mat('#e03a4a') : skin); hand.position.y = -0.36; arm.add(hand);
    arm.rotation.z = sx * 0.12;
  }
  const head = new THREE.Group(); head.position.y = 1.18; g.add(head);
  const hatKind = pick(r, O.hats);
  if (hatKind === 'pumpkin') {
    // trick-or-treater with a jack-o'-lantern head
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mat('#f08a24')); p.scale.y = 0.85; head.add(p);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), mat('#ffd27a', { emissive: '#ffb030', emissiveIntensity: 1.2 })); face.position.set(0, -0.04, 0.23); head.add(face);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 5), mat('#4a6a2a')); stem.position.y = 0.24; head.add(stem);
  } else {
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skin); head.add(face);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.028, 5, 5), mat('#2a1d2a')); e.position.set(sx * 0.07, 0.02, 0.185); head.add(e); }
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.set(0, 0.03, -0.02); head.add(hair);
    if (hatKind === 'sunhat') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 14), mat(pick(r, ['#f4e0b0', '#ffffff', '#ffd0e0'])));
      brim.position.y = 0.13; head.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 12), brim.material); crown.position.y = 0.2; head.add(crown);
    } else if (hatKind === 'cap') {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.215, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(pick(r, ['#ff4a5a', '#3a6ab8', '#ffd34a'])));
      c.position.y = 0.04; head.add(c);
      const peak = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.16), c.material); peak.position.set(0, 0.06, 0.2); head.add(peak);
    } else if (hatKind === 'shades') {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.04), mat('#1a1a22')); sh.position.set(0, 0.03, 0.19); head.add(sh);
    } else if (hatKind === 'witch') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 12), mat('#2a1d3a')); brim.position.y = 0.13; head.add(brim);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 10), brim.material); cone.position.y = 0.4; cone.rotation.z = 0.15; head.add(cone);
    } else if (hatKind === 'beanie' || hatKind === 'beanieScarf') {
      const col = mat(pick(r, ['#e03a4a', '#2f8a5a', '#ffd34a', '#3a6ab8', '#ffffff']));
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), col); b.position.y = 0.04; b.scale.y = 1.1; head.add(b);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat('#ffffff')); pom.position.y = 0.29; head.add(pom);
    }
    if (hatKind === 'scarf' || hatKind === 'beanieScarf' || puffy) {
      const sc = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 12), mat(pick(r, ['#e03a4a', '#ffd34a', '#2f8a5a', '#c8742c']))); sc.rotation.x = Math.PI / 2; sc.position.y = 1.0; g.add(sc);
    }
  }
  if (hatKind === 'ghost') {
    // a sheet-ghost costume over everything but the feet
    const sheet = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.25, 10, 1, true), mat('#f6f4ff', { side: THREE.DoubleSide }));
    sheet.position.y = 0.92; g.add(sheet);
    const top2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), sheet.material); top2.position.y = 1.4; g.add(top2);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 5), mat('#1a1a22')); e.position.set(sx * 0.08, 1.42, 0.2); g.add(e); }
    head.visible = false; arms.forEach(a => (a.visible = false));
  }
  // a lantern for walking about after dark
  const lantern = new THREE.Group();
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), mat('#fff0b8', { emissive: '#ffc76a', emissiveIntensity: 2 }));
  lantern.add(lamp); lantern.position.set(0, -0.46, 0.06); lantern.visible = false; arms[1].add(lantern);
  g.scale.setScalar(kid ? 0.95 : 1.25);   // big enough to spot from the game camera, still smaller than Petra
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, legs, arms, head, lantern, kid };
}

// "!" bubble shown over a panicking villager
let bangTex = null;
function bang() {
  if (!bangTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 28, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#e03a4a'; x.font = '900 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 32, 35);
    bangTex = new THREE.CanvasTexture(c); bangTex.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bangTex, depthTest: false }));
  s.scale.setScalar(0.5); s.renderOrder = 12; s.visible = false;
  return s;
}

// ---------- Animals ----------
const ANIMALS = {
  spring: [['bunny', 3], ['duck', 2]],
  summer: [['gull', 3], ['crab', 2]],
  autumn: [['squirrel', 3], ['deer', 1]],
  winter: [['fox', 2], ['hare', 3]],
};
// speed: walk units/s · gait: 'hop' | 'walk' | 'dash' | 'side' | 'waddle' · flee: run speed
const GAIT = {
  bunny: { speed: 1.6, gait: 'hop', flee: 5.5, rad: 0.4 }, hare: { speed: 1.8, gait: 'hop', flee: 6, rad: 0.4 },
  duck: { speed: 0.8, gait: 'waddle', flee: 2.8, rad: 0.3 }, gull: { speed: 0.9, gait: 'walk', flee: 6, rad: 0.3, flies: true },
  crab: { speed: 0.9, gait: 'side', flee: 3, rad: 0.3 }, squirrel: { speed: 2.4, gait: 'dash', flee: 6.5, rad: 0.25 },
  deer: { speed: 0.9, gait: 'walk', flee: 4.5, rad: 0.75 }, fox: { speed: 1.4, gait: 'walk', flee: 5.5, rad: 0.5 },
};

function animalModel(kind, r) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; body.add(o); return o; };
  const S = (rad, w = 8, h = 6) => new THREE.SphereGeometry(rad, w, h);
  const eye = mat('#1a1a22');
  let wings = null;
  if (kind === 'bunny' || kind === 'hare') {
    const fur = mat(kind === 'hare' ? '#f4f4fa' : pick(r, ['#c8a888', '#a88a6a', '#e8e0d8']));
    add(S(0.24), fur, 0, 0.24, 0, 1, 0.9, 1.25);
    add(S(0.16), fur, 0, 0.42, 0.24);
    for (const sx of [-1, 1]) {
      const ear = add(new THREE.CapsuleGeometry(0.045, 0.24, 2, 5), fur, sx * 0.06, 0.66, 0.2); ear.rotation.z = sx * 0.15;
      if (kind === 'hare') add(S(0.045, 5, 4), mat('#3a3a44'), sx * 0.075, 0.82, 0.2);
      add(S(0.025, 5, 4), eye, sx * 0.08, 0.45, 0.37);
    }
    add(S(0.08, 6, 5), mat('#ffffff'), 0, 0.28, -0.3);
  } else if (kind === 'duck') {
    const drake = r() < 0.5;
    add(S(0.24), mat(drake ? '#8a6a4a' : '#c8a878'), 0, 0.26, 0, 1, 0.8, 1.35);
    add(S(0.13), mat(drake ? '#2f7a4a' : '#b8986a'), 0, 0.48, 0.24);
    add(new THREE.BoxGeometry(0.1, 0.04, 0.14), mat('#f0a030'), 0, 0.46, 0.38);
    for (const sx of [-1, 1]) add(S(0.022, 5, 4), eye, sx * 0.07, 0.52, 0.32);
    add(new THREE.ConeGeometry(0.08, 0.16, 5), mat(drake ? '#6a4a3a' : '#a88a5a'), 0, 0.32, -0.34).rotation.x = -1.2;
  } else if (kind === 'gull') {
    const white = mat('#f6f6fa');
    add(S(0.2), white, 0, 0.3, 0, 1, 0.85, 1.6);
    add(S(0.12), white, 0, 0.48, 0.24);
    add(new THREE.ConeGeometry(0.035, 0.16, 5), mat('#f0c030'), 0, 0.46, 0.4).rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) add(S(0.02, 5, 4), eye, sx * 0.06, 0.52, 0.31);
    wings = [-1, 1].map(sx => { const w = new THREE.Group(); w.position.set(sx * 0.15, 0.36, 0); body.add(w);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.26), mat('#a8b0c0')); m.position.x = sx * 0.24; m.castShadow = true; w.add(m); w.rotation.y = sx * -1.3; return w; });
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 4), mat('#f0a030'), sx * 0.06, 0.08, 0);
  } else if (kind === 'crab') {
    const red = mat('#e0503a');
    add(S(0.22, 8, 5), red, 0, 0.14, 0, 1.2, 0.5, 0.9);
    for (const sx of [-1, 1]) {
      add(S(0.08, 6, 5), red, sx * 0.3, 0.16, 0.16);
      add(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 4), red, sx * 0.07, 0.26, 0.12);
      add(S(0.03, 5, 4), eye, sx * 0.07, 0.32, 0.12);
      for (const k of [-1, 0, 1]) { const l = add(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 4), red, sx * 0.28, 0.08, k * 0.1); l.rotation.z = sx * 1.1; }
    }
  } else if (kind === 'squirrel') {
    const fur = mat(pick(r, ['#b8582a', '#8a5a3a']));
    add(S(0.14), fur, 0, 0.2, 0, 1, 1.1, 1.3);
    add(S(0.1), fur, 0, 0.36, 0.14);
    for (const sx of [-1, 1]) { add(new THREE.ConeGeometry(0.035, 0.08, 4), fur, sx * 0.05, 0.47, 0.13); add(S(0.018, 4, 4), eye, sx * 0.05, 0.38, 0.23); }
    const tail = add(S(0.14), fur, 0, 0.38, -0.2, 0.8, 1.7, 0.8); tail.rotation.x = -0.4;
  } else if (kind === 'deer') {
    const fur = mat('#a8703a'), stag = r() < 0.5;
    add(S(0.32), fur, 0, 0.82, 0, 0.8, 0.75, 1.5);
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(new THREE.CylinderGeometry(0.04, 0.035, 0.62, 5), fur, sx * 0.12, 0.31, sz * 0.3);
    const neck = add(new THREE.CylinderGeometry(0.08, 0.11, 0.4, 6), fur, 0, 1.08, 0.36); neck.rotation.x = 0.5;
    add(S(0.13), fur, 0, 1.28, 0.48, 0.85, 0.9, 1.3);
    add(S(0.05, 5, 4), mat('#2a1d18'), 0, 1.25, 0.64);
    for (const sx of [-1, 1]) { add(new THREE.ConeGeometry(0.05, 0.14, 4), fur, sx * 0.1, 1.4, 0.42); add(S(0.025, 4, 4), eye, sx * 0.08, 1.31, 0.56); }
    add(S(0.06, 5, 4), mat('#ffffff'), 0, 0.9, -0.48);
    if (stag) for (const sx of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.02, 0.025, 0.32, 4), mat('#d8c8a8'), sx * 0.08, 1.52, 0.44); a.rotation.z = -sx * 0.4; }
  } else if (kind === 'fox') {
    const fur = mat('#f4f4fa');
    add(S(0.2), fur, 0, 0.34, 0, 0.85, 0.8, 1.6);
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 4), fur, sx * 0.08, 0.11, sz * 0.2);
    add(S(0.13), fur, 0, 0.48, 0.32);
    add(new THREE.ConeGeometry(0.06, 0.16, 5), fur, 0, 0.45, 0.46).rotation.x = Math.PI / 2;
    add(S(0.025, 4, 4), mat('#1a1a22'), 0, 0.45, 0.54);
    for (const sx of [-1, 1]) { add(new THREE.ConeGeometry(0.05, 0.12, 4), fur, sx * 0.07, 0.62, 0.3); add(S(0.022, 4, 4), eye, sx * 0.06, 0.51, 0.43); }
    const tail = add(S(0.1), fur, 0, 0.36, -0.42, 0.9, 0.9, 2.2); tail.rotation.x = 0.4;
  }
  return { g, body, wings };
}

// Gull wings: spread and flapping in the air, folded back along the body on the ground.
function foldWings(a, k) {
  a.wings.forEach((w, i) => {
    const sx = i ? 1 : -1;
    w.rotation.y = k > 0 ? 0 : sx * -1.3;
    w.rotation.z = k > 0 ? -sx * Math.sin(a.phase * 3) * 0.9 : 0;
  });
}

// ---------- Life manager ----------
export class Life {
  constructor(world, season, seed) {
    const lowPower = Math.min(innerWidth, innerHeight) < 500;   // phones: fewer walkers (same test as main.js)
    this.world = world;
    this.r = rng(seed * 7 + 3);
    this.villagers = []; this.animals = [];
    this.night = 0; this.alarm = false;
    this.group = new THREE.Group(); world.root.add(this.group);
    const r = this.r;
    // Villagers live in the homes nearest the road (that's where the action is), one each.
    const homes = [...world.homes].filter(h => h.house.visible && world.walkable(h.doorX + h.outX * 0.8, h.doorZ + h.outZ * 0.8, 0.3))
      .sort((a, b) => a.roadDist - b.roadDist).slice(0, lowPower ? 5 : 8);
    for (const home of homes) {
      const m = villagerModel(r, season);
      const bubble = bang(); bubble.position.y = 1.75; m.g.add(bubble);
      m.g.visible = false; this.group.add(m.g);
      this.villagers.push({ ...m, bubble, home, state: 'inside', wait: 0.5 + r() * 3, trail: [], target: null, phase: r() * 6, speed: 1.1 + r() * 0.3, said: false });
    }
    for (const [kind, n] of ANIMALS[season]) for (let i = 0; i < (lowPower ? Math.ceil(n / 2) : n); i++) {
      const spot = this.randomSpot(GAIT[kind].rad, -18, 18.5);
      if (!spot) continue;
      const m = animalModel(kind, r);
      m.g.scale.setScalar(kind === 'deer' ? 1.25 : 1.5);
      m.g.position.set(spot[0], 0, spot[1]); m.g.rotation.y = r() * 6;
      this.group.add(m.g);
      this.animals.push({ ...m, kind, G: GAIT[kind], target: null, wait: r() * 3, phase: r() * 6, flee: 0, fly: 0 });
    }
  }

  randomSpot(rad, zMin, zMax, near = null, within = 6) {
    for (let i = 0; i < 40; i++) {
      const x = near ? near[0] + (this.r() - 0.5) * 2 * within : -12 + this.r() * 24;
      const z = near ? near[1] + (this.r() - 0.5) * 2 * within : zMin + this.r() * (zMax - zMin);
      if (z < zMin || z > zMax) continue;
      if (this.world.walkable(x, z, rad)) return [x, z];
    }
    return null;
  }

  // A wave starts: everyone outside panics and runs home; animals bolt.
  panic(ui) {
    this.alarm = true;
    let shouted = 0;
    for (const v of this.villagers) {
      if (v.state === 'inside') continue;
      v.state = 'fleeing'; v.bubble.visible = true; v.target = null;
      if (ui && shouted < 2 && this.r() < 0.6) { shouted++; ui.floater(v.g.position.x, 2.2, v.g.position.z, pick(this.r, ['Eek!', 'Raccoons!', 'Hide the snacks!', 'Run!', 'Not again!', 'Lock the bins!']), '#ffffff'); }
    }
    for (const a of this.animals) a.flee = 1.5 + this.r();
  }
  // Wave over (or level won): villagers come back out after a moment.
  calm() {
    this.alarm = false;
    for (const v of this.villagers) if (v.state === 'inside') v.wait = 1 + this.r() * 4;
  }

  update(dt, thieves) {
    if (dt <= 0) return;
    const W = this.world, r = this.r;
    for (const v of this.villagers) {
      const P = v.g.position;
      if (v.state === 'inside') {
        if (this.alarm || (v.wait -= dt) > 0) continue;
        // step out of the front door
        v.state = 'out'; v.g.visible = true; v.bubble.visible = false;
        P.set(v.home.doorX, 0, v.home.doorZ);
        v.trail = [[P.x, P.z]];
        v.target = [v.home.doorX + v.home.outX * 1.2, v.home.doorZ + v.home.outZ * 1.2];
        v.wait = 0;
      }
      let speed = v.speed;
      if (v.state === 'fleeing') {
        // retrace the way they came: every leg of the trail was clear, so the way home is too
        speed *= 3.2;
        if (!v.target) v.target = v.trail.pop() || [v.home.doorX, v.home.doorZ];
      } else if (!v.target) {
        if ((v.wait -= dt) > 0) { this.idle(v, dt); continue; }
        // wander: a short clear walk, mostly staying near home, sometimes heading back toward it
        const homeward = v.trail.length > 4 || r() < 0.2;
        const goal = homeward && v.trail.length > 1 ? v.trail[v.trail.length - 2] : null;
        if (goal) { v.target = goal; v.trail.pop(); v.trail.pop(); }
        else {
          const s = this.randomSpot(0.3, -3.6, 19, [P.x, P.z], 3.5);
          if (s && W.clearLine(P.x, P.z, s[0], s[1], 0.25)) v.target = s; else { v.wait = 0.5; continue; }
        }
      }
      const dx = v.target[0] - P.x, dz = v.target[1] - P.z, d = Math.hypot(dx, dz);
      if (d < 0.08) {
        if (v.state === 'fleeing') {
          if (!v.trail.length && Math.hypot(P.x - v.home.doorX, P.z - v.home.doorZ) < 0.2) { v.state = 'inside'; v.g.visible = false; v.bubble.visible = false; }
          v.target = null; continue;
        }
        v.trail.push([P.x, P.z]); v.target = null; v.wait = 0.6 + r() * 2.5;
        continue;
      }
      const step = Math.min(d, speed * dt);
      P.x += dx / d * step; P.z += dz / d * step;
      v.g.rotation.y = Math.atan2(dx, dz);
      this.walkPose(v, dt, speed, v.state === 'fleeing');
    }
    for (const v of this.villagers) v.lantern.visible = this.night > 0.35;

    for (const a of this.animals) this.updateAnimal(a, dt, thieves);
  }

  idle(v, dt) {
    v.phase += dt * 2;
    v.legs.forEach(l => (l.rotation.x *= 0.85));
    v.arms.forEach((a, i) => { a.rotation.x *= 0.85; a.rotation.z = (i ? -1 : 1) * 0.12; });
    // a little wave now and then
    if (Math.sin(v.phase * 0.7) > 0.93) v.arms[0].rotation.z = 2.4 + Math.sin(v.phase * 12) * 0.3;
    v.g.position.y = 0;
  }
  walkPose(v, dt, speed, panicking) {
    v.phase += dt * speed * 7;
    const s = Math.sin(v.phase);
    v.legs[0].rotation.x = s * 0.7; v.legs[1].rotation.x = -s * 0.7;
    if (panicking) { v.arms[0].rotation.z = 2.6 + s * 0.3; v.arms[1].rotation.z = -2.6 - s * 0.3; v.arms.forEach(a => (a.rotation.x = 0)); }
    else { v.arms[0].rotation.x = -s * 0.5; v.arms[1].rotation.x = s * 0.5; v.arms[0].rotation.z = 0.12; v.arms[1].rotation.z = -0.12; }
    v.g.position.y = Math.abs(Math.cos(v.phase)) * (panicking ? 0.12 : 0.04);
  }

  updateAnimal(a, dt, thieves) {
    const P = a.g.position, G = a.G, r = this.r;
    // a raccoon close by sends it running the other way
    let tx = 0, tz = 0, near = false;
    for (const t of thieves) { const d = Math.hypot(t.x - P.x, t.z - P.z); if (d < 3) { near = true; tx += (P.x - t.x) / (d + 0.1); tz += (P.z - t.z) / (d + 0.1); } }
    if (near && a.flee <= 0.2) { a.flee = 1.2; a.target = null; if (G.flies) a.fly = 1.6; }
    if (a.flee > 0 && !a.target) {
      if (!near) { const ang = r() * Math.PI * 2; tx = Math.cos(ang); tz = Math.sin(ang); }
      const len = Math.hypot(tx, tz) || 1;
      for (const k of [3, 2, 1.2]) {
        const x = P.x + tx / len * k, z = P.z + tz / len * k;
        if (this.world.walkable(x, z, G.rad) && this.world.clearLine(P.x, P.z, x, z, G.rad)) { a.target = [x, z]; break; }
      }
      if (!a.target && G.flies) a.fly = 1.6;   // gulls just take off
    }
    a.flee = Math.max(0, a.flee - dt);
    const speed = a.flee > 0 ? G.flee : G.speed;
    if (!a.target) {
      if ((a.wait -= dt) > 0) { this.animalIdle(a, dt); return; }
      const s = this.randomSpot(G.rad, -18, 18.5, [P.x, P.z], 4);
      if (s && this.world.clearLine(P.x, P.z, s[0], s[1], G.rad)) a.target = s;
      a.wait = 0.4;
      if (!a.target) return;
    }
    const dx = a.target[0] - P.x, dz = a.target[1] - P.z, d = Math.hypot(dx, dz);
    if (d < 0.06) { a.target = null; a.wait = 1 + r() * 4; return; }
    const step = Math.min(d, speed * dt);
    P.x += dx / d * step; P.z += dz / d * step;
    const face = Math.atan2(dx, dz) + (G.gait === 'side' ? Math.PI / 2 : 0);
    a.g.rotation.y += ((face - a.g.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 10);
    a.phase += dt * speed * 6;
    const s = Math.sin(a.phase);
    a.body.position.y = G.gait === 'hop' ? Math.abs(s) * 0.28 : G.gait === 'dash' ? Math.abs(s) * 0.1 : Math.abs(s) * 0.03;
    a.body.rotation.z = G.gait === 'waddle' ? s * 0.18 : 0;
    if (a.wings) { a.fly = Math.max(0, a.fly - dt); const k = Math.min(1, a.fly); P.y = Math.sin(k * Math.PI) * 1.6; foldWings(a, k); }
  }
  animalIdle(a, dt) {
    a.phase += dt * 3;
    a.body.position.y = 0; a.body.rotation.z = 0;
    // a little nibble / look-around
    a.body.rotation.x = Math.max(0, Math.sin(a.phase * 0.8)) * 0.25;
    if (a.wings) { a.fly = Math.max(0, a.fly - dt); const k = Math.min(1, a.fly); a.g.position.y = Math.sin(k * Math.PI) * 1.6; foldWings(a, k); }
  }
}
