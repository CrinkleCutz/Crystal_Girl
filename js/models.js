import * as THREE from 'three';
import { SEEDS } from './config.js';
import { tex } from './textures.js';

const matCache = {};
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache[key]) {
    matCache[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...opts });
  }
  return matCache[key];
}
export function crystalMat(color, glow = 0.55) {
  return new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: glow, roughness: 0.12, metalness: 0.05,
    flatShading: true, transparent: true, opacity: 0.93,
  });
}
function shadow(o) {
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}

// ---------- Crystal ----------
const crystalGeoCache = {};
function crystalGeo(h, r) {
  const k = h.toFixed(2) + r.toFixed(2);
  if (crystalGeoCache[k]) return crystalGeoCache[k];
  const body = new THREE.CylinderGeometry(r, r * 0.9, h, 6, 1);
  body.translate(0, h / 2, 0);
  const tip = new THREE.ConeGeometry(r, r * 1.9, 6, 1);
  tip.translate(0, h + r * 0.95, 0);
  const merged = mergeGeos([body, tip]);
  crystalGeoCache[k] = merged;
  return merged;
}
function mergeGeos(geos) {
  // tiny merge for non-indexed position/normal geometry
  const parts = geos.map(g => g.toNonIndexed());
  let n = 0; parts.forEach(p => (n += p.attributes.position.count));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    o += p.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}
export function crystal(color, h = 1, r = 0.3, glow) {
  return shadow(new THREE.Mesh(crystalGeo(h, r), crystalMat(color, glow)));
}

// A crystal tower: cluster grows with level. Returns group with .userData.core
export function crystalTower(seed, level = 1) {
  const s = SEEDS[seed];
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1, 0.35, 8), mat('#a58a7c'));
  base.position.y = 0.17;
  g.add(shadow(base));
  const cm = crystalMat(s.color, 0.6);
  const main = new THREE.Mesh(crystalGeo(1.1 + level * 0.45, 0.28 + level * 0.05), cm);
  main.position.y = 0.3;
  g.add(shadow(main));
  const n = 2 + level * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + level;
    const m = new THREE.Mesh(crystalGeo(0.4 + ((i * 37) % 10) / 18 + level * 0.15, 0.14 + level * 0.02), cm);
    m.position.set(Math.cos(a) * 0.42, 0.3, Math.sin(a) * 0.42);
    m.rotation.z = Math.cos(a) * -0.45;
    m.rotation.x = Math.sin(a) * 0.45;
    g.add(shadow(m));
  }
  // signature details per type
  if (seed === 'rose') {
    const petal = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 18), crystalMat('#ffd0e6', 0.8));
    petal.rotation.x = Math.PI / 2; petal.position.y = 0.45;
    g.add(petal);
  } else if (seed === 'geode') {
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#6b6f88'));
    bowl.rotation.x = Math.PI; bowl.position.y = 0.85;
    g.add(shadow(bowl));
  } else if (seed === 'citrine') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 6, 16), crystalMat('#fff0b8', 1.2));
    halo.position.y = 2.2 + level * 0.45;
    g.add(halo);
    g.userData.halo = halo;
  }
  const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex('glow'), color: s.glow, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glowSprite.scale.setScalar(2.6 + level * 0.5);
  glowSprite.position.y = 1.2 + level * 0.3;
  g.add(glowSprite);
  g.userData.core = main;
  g.userData.mat = cm;
  return g;
}

// ---------- Raccoon gang ----------
export function raccoon(type) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const fur = mat('#8c8a93'), dark = mat('#2c2a33'), light = mat('#e9e4dc');
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), fur);
  torso.scale.set(1, 1.05, 1.15); torso.position.y = 0.55;
  body.add(torso);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), light);
  belly.position.set(0, 0.5, 0.22); belly.scale.set(1, 1.1, 0.6);
  body.add(belly);
  const head = new THREE.Group(); head.position.set(0, 1.05, 0.1);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), fur);
  skull.scale.set(1.15, 0.95, 1);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 8), light);
  snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.06, 0.38);
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), dark);
  nose.position.set(0, -0.06, 0.55);
  head.add(nose);
  // bandit mask
  const mask = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.07, 6, 16, Math.PI * 1.1), dark);
  mask.rotation.set(0, 0, Math.PI * -0.05 + Math.PI * 0.95); mask.scale.set(1.2, 0.55, 1.15);
  mask.position.set(0, 0.06, 0.06);
  head.add(mask);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.13, 0.12), dark);
  band.position.set(0, 0.05, 0.27);
  head.add(band);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.4 }));
    eye.position.set(sx * 0.14, 0.06, 0.33);
    head.add(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 5), fur);
    ear.position.set(sx * 0.22, 0.3, -0.02); ear.rotation.z = -sx * 0.35;
    head.add(ear);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), dark);
    foot.scale.set(1, 0.6, 1.4); foot.position.set(sx * 0.2, 0.08, 0.05);
    body.add(foot);
    foot.userData.side = sx;
    (g.userData.feet ??= []).push(foot);
  }
  // striped tail
  const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.42); tail.rotation.x = -0.9;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.13 - i * 0.012, 0.14 - i * 0.012, 0.16, 8), i % 2 ? dark : fur);
    seg.position.y = -i * 0.15; seg.rotation.x = 0;
    tail.add(seg);
  }
  body.add(tail);
  g.userData.tail = tail;

  // outfits
  if (type === 'bruiser') {
    const shirt = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.35, 10), mat('#3b3550'));
    shirt.position.y = 0.62; body.add(shirt);
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.465, 0.06, 10), mat('#f2efe8'));
      s.position.y = 0.55 + i * 0.13; body.add(s);
    }
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c0455a'));
    beanie.position.y = 0.12; head.add(beanie);
  } else if (type === 'dasher') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 6, 12), mat('#ffcf4a'));
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.85; body.add(scarf);
    const tailScarf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.5), mat('#ffcf4a'));
    tailScarf.position.set(0.15, 0.85, -0.35); body.add(tailScarf);
    g.userData.scarf = tailScarf;
  } else if (type === 'boss') {
    const crown = new THREE.Group(); crown.position.y = 0.3;
    const ringM = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.12, 8, 1, true), mat('#ffd36b', { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
    crown.add(ringM);
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), mat('#ffd36b', { metalness: 0.6, roughness: 0.3 }));
      const a = (i / 5) * Math.PI * 2; sp.position.set(Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22);
      crown.add(sp);
    }
    head.add(crown);
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat('#c9a46a'));
    sack.scale.set(1, 1.1, 0.9); sack.position.set(0, 0.85, -0.5);
    body.add(sack);
    g.userData.sack = sack;
    const cape = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 10, 1, true), mat('#7a2f5c', { side: THREE.DoubleSide }));
    cape.position.set(0, 0.55, -0.05); body.add(cape);
  } else if (type === 'stack') {
    // Three raccoons in a trench coat. Fooling no one.
    torso.visible = belly.visible = false;
    const coatM = mat('#b08a5a');
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.55, 1.5, 10), coatM);
    coat.position.y = 0.9; body.add(coat);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 6, 12), coatM);
    collar.rotation.x = Math.PI / 2; collar.position.y = 1.62; body.add(collar);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.49, 0.1, 10), mat('#4a3424'));
    belt.position.y = 0.72; body.add(belt);
    for (const y of [1.25, 1.0]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), mat('#2c2a33'));
      btn.position.set(0, y, 0.43); body.add(btn);
    }
    head.position.y = 1.95;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 14), mat('#3a3040'));
    brim.position.y = 0.22; head.add(brim);
    const crownH = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.26, 12), mat('#3a3040'));
    crownH.position.y = 0.36; head.add(crownH);
    // a second raccoon peeking out between the buttons
    const peek = new THREE.Group(); peek.position.set(0.12, 1.1, 0.36);
    const pf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), fur); peek.add(pf);
    const pm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), dark); pm.position.set(0, 0.03, 0.15); peek.add(pm);
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 5), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.4 }));
      e.position.set(sx * 0.08, 0.04, 0.19); peek.add(e);
    }
    body.add(peek);
    tail.position.y = 0.2;
  } else {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), mat('#5d4a8c'));
    bag.position.set(0.32, 0.52, 0.05); bag.rotation.z = 0.2; body.add(bag);
  }
  g.userData.body = body;
  g.userData.head = head;
  return shadow(g);
}

// ---------- Petra (Crystal Girl) ----------
export function petra() {
  const g = new THREE.Group();
  const skin = mat('#d9956f'), hair = mat('#6a3d2a'), jacket = mat('#8a6cff'), pants = mat('#3a3360');
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 3, 6), pants);
    leg.position.set(sx * 0.12, 0.32, 0); g.add(leg); legs.push(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), mat('#f2efe8'));
    shoe.position.set(0, -0.28, 0.04); leg.add(shoe);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.38, 3, 8), jacket);
  torso.position.y = 0.92; g.add(torso);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12), crystalMat('#7fead8', 0.8));
  trim.rotation.x = Math.PI / 2; trim.position.y = 1.18; g.add(trim);
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * 0.3, 1.12, 0);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.38, 3, 6), jacket);
    a.position.y = -0.22; arm.add(a);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), skin);
    hand.position.y = -0.46; arm.add(hand);
    arm.rotation.z = sx * 0.15;
    g.add(arm); arms.push(arm);
  }
  const head = new THREE.Group(); head.position.y = 1.5; g.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), skin);
  head.add(face);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hair);
  hairBack.position.set(0, 0.03, -0.03); head.add(hairBack);
  const longHair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.18), hair);
  longHair.position.set(0, -0.22, -0.16); head.add(longHair);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), mat('#2a1d2a'));
    eye.position.set(sx * 0.09, 0.02, 0.23); head.add(eye);
  }
  // crystal hair clip
  const clip = crystal('#ff9ec7', 0.12, 0.05, 1);
  clip.position.set(0.2, 0.18, 0.08); clip.rotation.z = -0.6; head.add(clip);
  // floating crystal companion
  const orb = crystal('#7fead8', 0.18, 0.08, 1.2);
  orb.position.set(0.5, 1.7, 0.2); g.add(orb);
  g.userData = { legs, arms, head, orb };
  return shadow(g);
}

// ---------- Scenery ----------
const CANOPY = {
  round: ['#3d6b45', '#4b7a4a', '#5c8a4c', '#355f43'],
  blossom: ['#ffc4dc', '#ffb0d0', '#ffe0ec', '#f7a6c8'],
  autumn: ['#e8742c', '#d9532b', '#f0a63a', '#b8462a'],
  summer: ['#4f9a3e', '#62ad45', '#3f8a3a', '#79bd4f'],
};
export function tree(r, scale = 1, kind = 'round') {
  if (kind === 'pine' || kind === 'snowpine') return pine(r, scale, kind === 'snowpine');
  if (kind === 'palm') return palm(r, scale);
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6), mat('#8a4b33'));
  trunk.position.y = 1.1; g.add(trunk);
  const greens = CANOPY[kind] || CANOPY.round;
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 + r() * 0.5, 0), mat(greens[(r() * 4) | 0]));
    c.position.set((r() - 0.5) * 1.1, 2.6 + i * 0.55, (r() - 0.5) * 1.1);
    c.rotation.set(r() * 3, r() * 3, 0);
    g.add(c);
  }
  g.scale.setScalar(scale);
  return shadow(g);
}

export function lavender(r) {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 3), mat('#4b7a4a'));
    const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 4), mat(r() < 0.5 ? '#9a86f0' : '#b39cff'));
    const x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.5, h = 0.4 + r() * 0.3;
    stem.position.set(x, h / 2, z); stem.scale.y = h / 0.5;
    bloom.position.set(x, h + 0.1, z); bloom.rotation.x = Math.PI;
    g.add(stem, bloom);
  }
  return g;
}

export function house(r, w, d, h, palette) {
  const g = new THREE.Group();
  const ft = tex('facade').clone();
  ft.needsUpdate = true;
  ft.repeat.set(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
  const wallHues = palette?.walls || ['#ffffff', '#ffe1d6', '#e4dcff', '#d8f5ee', '#fff1c7'];
  const hue = wallHues[(r() * wallHues.length) | 0];
  const wallMat = new THREE.MeshStandardMaterial({ map: ft, color: hue, roughness: 0.9 });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  walls.position.y = h / 2; g.add(walls);
  const roofs = palette?.roofs || ['#a596f0', '#ec8c7a', '#7fb0e8', '#f0b07a', '#86c9a8'];
  const roofColor = roofs[(r() * roofs.length) | 0];
  const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.4 + r(), 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ map: tex('roof'), color: roofColor, roughness: 0.8, flatShading: true }));
  roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  roof.position.y = h + 0.7;
  g.add(roof);
  if (r() < 0.5) {
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1, 0.35), mat('#8a5a52'));
    chim.position.set(w * 0.25, h + 0.9, d * 0.1); g.add(chim);
  }
  return shadow(g);
}

export function lamp() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.2, 6), mat('#2f2a3a'));
  pole.position.y = 1.1; g.add(pole);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat('#fff0b8', { emissive: '#ffd27a', emissiveIntensity: 2 }));
  bulb.position.y = 2.25; g.add(bulb);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: '#ffd27a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(1.6); s.position.y = 2.25; g.add(s);
  g.userData.glow = s;
  return shadow(g);
}

export function trashCan() {
  const g = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.7, 10), mat('#6b8a8f', { metalness: 0.4, roughness: 0.5 }));
  can.position.y = 0.35; g.add(can);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 10), mat('#7d9ca1', { metalness: 0.4, roughness: 0.5 }));
  lid.position.y = 0.74; g.add(lid);
  g.userData.lid = lid;
  return shadow(g);
}

export function pine(r, scale = 1, snowy = false) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.2, 6), mat('#6e4630'));
  trunk.position.y = 0.6; g.add(trunk);
  const green = ['#2f5e48', '#386b4f', '#2a5440'][(r() * 3) | 0];
  for (let i = 0; i < 3; i++) {
    const rad = 1.5 - i * 0.38, h = 1.6 - i * 0.2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), mat(green));
    c.position.y = 1.4 + i * 0.95; g.add(c);
    if (snowy) {
      const sn = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.62, h * 0.42, 7), mat('#f4f8ff'));
      sn.position.y = c.position.y + h * 0.3; g.add(sn);
    }
  }
  g.scale.setScalar(scale * (0.85 + r() * 0.3));
  return shadow(g);
}

export function palm(r, scale = 1) {
  const g = new THREE.Group();
  const lean = (r() - 0.5) * 0.5;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 6), mat(i % 2 ? '#a07850' : '#8a6440'));
    seg.position.set(lean * i * 0.35, 0.35 + i * 0.66, 0); seg.rotation.z = -lean * 0.4; g.add(seg);
  }
  const top = new THREE.Vector3(lean * 2.1, 4.1, 0);
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 2.1), mat(i % 2 ? '#3f9a4a' : '#57b04f'));
    leaf.geometry.translate(0, 0, 1.0);
    leaf.position.copy(top); leaf.rotation.set(0.45, (i / 7) * Math.PI * 2, 0, 'YXZ');
    g.add(leaf);
  }
  const nut = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), mat('#6a4a2a'));
  nut.position.copy(top).add(new THREE.Vector3(0.2, -0.2, 0.1)); g.add(nut);
  g.scale.setScalar(scale);
  return shadow(g);
}

// Buildings by theme style.
export function building(r, w, d, h, style, palette) {
  if (style === 'modern') return modernBlock(r, w, d, h, palette);
  if (style === 'chalet') return chalet(r, w, d, h, palette);
  return house(r, w, d, h, palette);
}

function modernBlock(r, w, d, h, palette) {
  const g = new THREE.Group();
  const gt = tex('glass').clone(); gt.needsUpdate = true;
  gt.repeat.set(Math.max(1, Math.round(w / 1.6)), Math.max(1, Math.round(h / 1.6)));
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: gt, color: palette.walls[(r() * palette.walls.length) | 0], roughness: 0.4, metalness: 0.1 }));
  body.position.y = h / 2; g.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.25, d + 0.2), mat(palette.roofs[(r() * palette.roofs.length) | 0]));
  cap.position.y = h + 0.12; g.add(cap);
  if (r() < 0.6) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.6), mat('#c9ced8'));
    ac.position.set((r() - 0.5) * w * 0.5, h + 0.45, (r() - 0.5) * d * 0.5); g.add(ac);
  }
  if (r() < 0.35) {
    // rooftop pool or garden
    const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.06, d * 0.5), r() < 0.5 ? waterMat() : mat('#6fbf5a'));
    top.position.set(0, h + 0.27, 0); g.add(top);
  }
  return shadow(g);
}

function chalet(r, w, d, h, palette) {
  const g = new THREE.Group();
  const wt = tex('wood').clone(); wt.needsUpdate = true;
  wt.repeat.set(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: wt, color: palette.walls[(r() * palette.walls.length) | 0], roughness: 0.9 }));
  walls.position.y = h / 2; g.add(walls);
  // steep gable roof with a thick layer of snow
  const roofH = 1.6 + r() * 0.6;
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, roofH)]);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: d + 0.5, bevelEnabled: false });
  roofGeo.translate(0, 0, -(d + 0.5) / 2);
  const roof = new THREE.Mesh(roofGeo, mat(palette.roofs[(r() * palette.roofs.length) | 0]));
  roof.position.y = h; g.add(roof);
  const snowGeo = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2 - 0.3, 0.32), new THREE.Vector2(w / 2 + 0.3, 0.32), new THREE.Vector2(0, roofH + 0.18)]), { depth: d + 0.55, bevelEnabled: false });
  snowGeo.translate(0, 0, -(d + 0.55) / 2);
  const snow = new THREE.Mesh(snowGeo, mat('#f6f9ff'));
  snow.position.y = h; g.add(snow);
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), mat('#8a6a5a'));
  chim.position.set(w * 0.22, h + roofH * 0.6, 0); g.add(chim);
  return shadow(g);
}

export function waterMat() {
  return new THREE.MeshStandardMaterial({ color: '#5fc8e8', emissive: '#2a8fb8', emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
}

// ---------- Themed props ----------
export function pumpkin(r, lit = true) {
  const g = new THREE.Group();
  const s = 0.35 + r() * 0.25;
  const body = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), mat('#f08a24'));
  body.scale.y = 0.75; body.position.y = s * 0.72; g.add(body);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.18, 5), mat('#5a7a3a'));
  stem.position.y = s * 1.45; g.add(stem);
  if (lit) {
    const faceMat = mat('#ffd060', { emissive: '#ff9a20', emissiveIntensity: 0.2 });
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.ConeGeometry(s * 0.18, s * 0.22, 3), faceMat);
      eye.position.set(sx * s * 0.32, s * 0.85, s * 0.92); eye.rotation.x = Math.PI / 2; g.add(eye);
    }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(s * 0.7, s * 0.12, 0.05), faceMat);
    mouth.position.set(0, s * 0.55, s * 0.95); g.add(mouth);
    g.userData.nightMat = faceMat;
  }
  g.rotation.y = r() * 6;
  return shadow(g);
}

export function haybale() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 12), mat('#e0b85a'));
  b.rotation.z = Math.PI / 2; b.position.y = 0.55; g.add(b);
  return shadow(g);
}

export function scarecrow() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5), mat('#7a5a3a')); pole.position.y = 1.1; g.add(pole);
  const arms = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), mat('#7a5a3a')); arms.position.y = 1.6; g.add(arms);
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.35), mat('#c0455a')); shirt.position.y = 1.45; g.add(shirt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat('#e8c87a')); head.position.y = 2.1; g.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.5, 8), mat('#6a4a2a')); hat.position.y = 2.45; g.add(hat);
  return shadow(g);
}

export function snowman(r) {
  const g = new THREE.Group();
  const snow = mat('#f6f9ff');
  for (const [rad, y] of [[0.55, 0.5], [0.4, 1.25], [0.28, 1.8]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), snow); b.position.y = y; g.add(b);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 6), mat('#f08a24')); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.8, 0.35); g.add(nose);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.32, 10), mat('#2c2a33')); hat.position.y = 2.15; g.add(hat);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 12), mat(r() < 0.5 ? '#c0455a' : '#3a7ac0')); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.55; g.add(scarf);
  g.rotation.y = r() * 6;
  return shadow(g);
}

export function candyCane(r) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), mat(i % 2 ? '#f6f2f0' : '#e03a4a'));
    seg.position.y = 0.11 + i * 0.22; g.add(seg);
  }
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.09, 6, 12, Math.PI), mat('#e03a4a'));
  hook.position.set(0.22, 1.54, 0); g.add(hook);
  g.rotation.y = r() * 6;
  return shadow(g);
}

export function skis(r) {
  const g = new THREE.Group();
  for (const dx of [-0.16, 0.16]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.05), mat(r() < 0.5 ? '#3a7ac0' : '#e03a4a'));
    s.position.set(dx, 0.92, 0); s.rotation.x = -0.2; g.add(s);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 4), mat('#c9ced8'));
  pole.position.set(0.45, 0.7, 0); pole.rotation.z = 0.2; g.add(pole);
  g.rotation.y = r() * 6;
  return shadow(g);
}

export function xmasTree(r) {
  const g = pine(r, 1.2, true);
  const colors = ['#ff5a6a', '#ffd36b', '#7fead8', '#b38cff', '#ffffff'];
  const lights = [];
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, y = 1.2 + (i / 18) * 2.6, rad = 1.35 - (i / 18) * 1.05;
    const m = mat(colors[i % colors.length], { emissive: colors[i % colors.length], emissiveIntensity: 0.3 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), m);
    b.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad); g.add(b);
    if (!lights.includes(m)) lights.push(m);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat('#ffd36b', { emissive: '#ffd36b', emissiveIntensity: 0.8 }));
  star.position.y = 4.15; g.add(star);
  g.userData.nightMats = lights;
  return g;
}

export function umbrella(r) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 5), mat('#f4f0e8')); pole.position.y = 1; g.add(pole);
  const c = ['#ff6a8a', '#ffd36b', '#5fc8e8', '#7fd88a'][(r() * 4) | 0];
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.5, 8), mat(c)); top.position.y = 2.05; g.add(top);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.2), mat('#ffffff')); chair.position.set(0.7, 0.3, 0); chair.rotation.x = 0.15; g.add(chair);
  return shadow(g);
}

export function pool(w, d) {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.22, d + 0.4), mat('#f4f0e8')); rim.position.y = 0.11; g.add(rim);
  const water = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), waterMat()); water.position.y = 0.23; g.add(water);
  g.userData.water = water;
  rim.receiveShadow = true;
  return g;
}

export function fountain() {
  const g = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.45, 14), mat('#e8e0d8')); basin.position.y = 0.22; g.add(basin);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.05, 14), waterMat()); water.position.y = 0.46; g.add(water);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 8), mat('#e8e0d8')); col.position.y = 0.95; g.add(col);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.3, 0.2, 10), mat('#e8e0d8')); bowl.position.y = 1.5; g.add(bowl);
  return shadow(g);
}

export function frozenPond(w, d) {
  const g = new THREE.Group();
  const ice = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 20), new THREE.MeshStandardMaterial({ color: '#cfe8ff', roughness: 0.08, metalness: 0.2, emissive: '#8ab8e8', emissiveIntensity: 0.15 }));
  ice.scale.set(w / 2, 1, d / 2); ice.position.y = 0.04; g.add(ice);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 5, 24), mat('#f6f9ff'));
  rim.rotation.x = Math.PI / 2; rim.scale.set(w / 2, d / 2, 1); rim.position.y = 0.06; g.add(rim);
  ice.receiveShadow = true;
  return g;
}

export function flowerBed(r, palette = ['#ff9ec7', '#ffd36b', '#b39cff', '#ffffff']) {
  const g = new THREE.Group();
  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.15, 0.8), mat('#6a4a3a')); soil.position.y = 0.07; g.add(soil);
  for (let i = 0; i < 10; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 5, 4), mat(palette[(r() * palette.length) | 0]));
    f.position.set(-0.75 + r() * 1.5, 0.25 + r() * 0.1, -0.3 + r() * 0.6); g.add(f);
  }
  g.rotation.y = r() * 6;
  return g;
}

export function fence(len = 3) {
  const g = new THREE.Group();
  const m = mat('#f4ece0');
  for (let i = 0; i <= len; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), m); p.position.set(i - len / 2, 0.35, 0); g.add(p); }
  for (const y of [0.25, 0.5]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.05), m); rail.position.y = y; g.add(rail); }
  return shadow(g);
}

export function sheep(r) {
  const g = new THREE.Group();
  const wool = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), mat('#fbf8f2')); wool.scale.set(1.2, 0.9, 0.9); wool.position.y = 0.55; g.add(wool);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 6), mat('#3a3440')); head.position.set(0.55, 0.65, 0); g.add(head);
  for (const [x, z] of [[0.25, 0.2], [0.25, -0.2], [-0.25, 0.2], [-0.25, -0.2]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 4), mat('#3a3440')); leg.position.set(x, 0.15, z); g.add(leg);
  }
  g.rotation.y = r() * 6;
  return shadow(g);
}

export function leafPile(r) {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 + r() * 0.2, 0), mat(['#e8742c', '#d9532b', '#f0a63a', '#a8502a'][(r() * 4) | 0]));
    l.position.set((r() - 0.5) * 1, 0.15 + r() * 0.2, (r() - 0.5) * 1); l.scale.y = 0.5; g.add(l);
  }
  return g;
}

export function mountain(r, h, snowy) {
  const g = new THREE.Group();
  const rad = h * (0.7 + r() * 0.3);
  const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), mat(snowy ? '#b8c4dc' : '#6a8a5a'));
  m.position.y = h / 2; g.add(m);
  if (snowy) {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.42, h * 0.42, 7), mat('#f6f9ff'));
    cap.position.y = h * 0.79; g.add(cap);
  }
  g.rotation.y = r() * 6;
  g.userData.rad = rad;
  return g;
}

export function hill(r, rad, color) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(color));
  m.scale.y = 0.35 + r() * 0.2;
  return m;
}

export function boat(r) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.9), mat(['#f4f0e8', '#ff6a8a', '#5f9ae8'][(r() * 3) | 0]));
  hull.position.y = 0.2; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), mat('#8a6440')); mast.position.y = 1.4; g.add(mast);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 3), mat('#ffffff')); sail.position.set(0.3, 1.5, 0); sail.scale.z = 0.1; g.add(sail);
  g.rotation.y = r() * 6;
  return g;
}

export function sunflower(r) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 5), mat('#4f8a3a')); stem.position.y = 0.65; g.add(stem);
  const petals = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 10), mat('#ffd34a')); petals.rotation.x = 1.2; petals.position.set(0, 1.35, 0.05); g.add(petals);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 10), mat('#6a4a2a')); mid.rotation.x = 1.2; mid.position.set(0, 1.36, 0.08); g.add(mid);
  g.rotation.y = r() * 6;
  return g;
}
