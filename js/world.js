import * as THREE from 'three';
import { PATH, PADS, PLOTS, VAULT_POS, TOTAL_SHARDS } from './config.js';
import { Path, rng } from './util.js';
import { tex } from './textures.js';
import * as M from './models.js';

export const BOUNDS = { minX: -13, maxX: 13, minZ: -19, maxZ: 20 };
const GARDEN_EDGE = -4.6; // z below this is Petra's secret garden

export function buildWorld(scene) {
  const r = rng(42);
  const root = new THREE.Group();
  scene.add(root);
  const path = new Path(PATH);

  // Ground: garden grass + city paving
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ map: tex('grass', 46), roughness: 1 }));
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true;
  root.add(grass);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(28, 26),
    new THREE.MeshStandardMaterial({ map: tex('cobble', 7), color: '#b4b8d4', roughness: 0.95 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.01, 8.4); plaza.receiveShadow = true;
  root.add(plaza);

  // Road along the path
  const roadMat = new THREE.MeshStandardMaterial({ map: tex('cobble', 1), color: '#ffe2c4', roughness: 0.9 });
  const W = 2.3;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i];
    const len = Math.hypot(bx - ax, bz - az);
    const t = roadMat.clone(); t.map = tex('cobble', 1).clone(); t.map.needsUpdate = true;
    t.map.repeat.set(1, len / W);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, len), t);
    seg.position.set((ax + bx) / 2, 0.04, (az + bz) / 2);
    seg.rotation.y = Math.atan2(bx - ax, bz - az);
    seg.receiveShadow = true;
    root.add(seg);
    const joint = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, 0.08, 16), roadMat);
    joint.position.set(bx, 0.04, bz); joint.receiveShadow = true;
    root.add(joint);
  }
  // Glowing footprints arrows hint thief direction
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#ffd0e6', transparent: true, opacity: 0.35 });
  for (let s = 2; s < path.length - 2; s += 3) {
    const p = path.at(s);
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 3), arrowMat);
    a.rotation.x = Math.PI / 2;
    a.rotation.z = -Math.atan2(p.dx, p.dz);
    a.position.set(p.x, 0.1, p.z);
    a.scale.set(1, 1, 0.2);
    root.add(a);
  }

  // City edge gate (where thieves enter / escape)
  const [sx, sz] = PATH[0];
  const gate = new THREE.Group();
  for (const dx of [-1.6, 1.6]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 0.5), new THREE.MeshStandardMaterial({ map: tex('brick'), roughness: 0.9 }));
    p.position.set(dx, 1.3, 0); gate.add(p);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.5, 0.25), M.mat('#3b2a5c'));
  sign.position.y = 2.7; gate.add(sign);
  gate.position.set(sx, 0, sz - 0.5);
  const can = M.trashCan(); can.position.set(sx + 2.2, 0, sz - 1.2); root.add(can);
  root.add(gate);

  // Houses: fill the city half away from road and pads
  const pads = PADS.map(([x, z]) => ({ x, z }));
  const blocked = (x, z, rad) =>
    path.distTo(x, z) < W / 2 + rad + 0.4 ||
    pads.some(p => Math.hypot(p.x - x, p.z - z) < 1.3 + rad) ||
    Math.abs(x - sx) < 2.6 && z > 16;
  const placed = [];
  for (let z = GARDEN_EDGE + 1.6; z <= 18.5; z += 2.6) {
    for (let x = -12; x <= 12; x += 2.6) {
      const w = 1.8 + r() * 0.8, d = 1.8 + r() * 0.8;
      const jx = x + (r() - 0.5) * 0.5, jz = z + (r() - 0.5) * 0.5;
      const rad = Math.max(w, d) * 0.6;
      if (blocked(jx, jz, rad)) continue;
      if (placed.some(p => Math.hypot(p[0] - jx, p[1] - jz) < 2.2)) continue;
      const roll = r();
      if (roll < 0.3) { continue; }
      if (roll < 0.42) {
        const t = M.tree(r, 0.7); t.position.set(jx, 0, jz); root.add(t);
      } else {
        const h = 1.8 + r() * 2.6 + (Math.abs(x) > 9 ? 1.5 : 0);
        const hs = M.house(r, w, d, h);
        hs.position.set(jx, 0, jz);
        hs.rotation.y = ((r() * 4) | 0) * Math.PI / 2;
        root.add(hs);
      }
      placed.push([jx, jz]);
    }
  }
  // Street lamps along the road
  for (let s = 4; s < path.length - 8; s += 7) {
    const p = path.at(s);
    const side = (s / 7) % 2 ? 1 : -1;
    const lx = p.x + p.dz * side * 1.6, lz = p.z - p.dx * side * 1.6;
    if (pads.some(q => Math.hypot(q.x - lx, q.z - lz) < 1.2)) continue;
    const l = M.lamp(); l.position.set(lx, 0, lz); root.add(l);
  }

  // ---------- The secret garden ----------
  // Hedge wall with a gap for the path
  const hedgeMat = M.mat('#3f6e45');
  for (let x = -13; x <= 13; x += 1.3) {
    if (Math.abs(x - -6) < 1.7) continue;
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), hedgeMat);
    h.position.set(x, 0.55, GARDEN_EDGE - 0.4); h.scale.set(1, 0.8, 0.8);
    h.castShadow = true;
    root.add(h);
  }
  // Arch over the garden entrance
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.18, 6, 16, Math.PI), M.mat('#6b8a4c'));
  arch.position.set(-6, 0, GARDEN_EDGE - 0.4);
  arch.castShadow = true;
  root.add(arch);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), M.mat(i % 2 ? '#ff9ec7' : '#b39cff'));
    fl.position.set(-6 + Math.cos(a) * 1.5, Math.sin(a) * 1.5, GARDEN_EDGE - 0.25);
    root.add(fl);
  }

  // Ruined tower (after refs: warm stone, violet roof)
  const tw = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({ map: tex('brick', 2), roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 7, 12), brickMat);
  body.position.y = 3.5; tw.add(body);
  const roofT = tex('roof', 3);
  const roofM = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.4, 12), new THREE.MeshStandardMaterial({ map: roofT, color: '#9484f0', roughness: 0.8, flatShading: true }));
  roofM.position.y = 8.7; tw.add(roofM);
  for (const [a, y] of [[0.4, 2.2], [0.9, 5], [-0.3, 4]]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.2), M.mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 1.2 }));
    win.position.set(Math.sin(a) * 2.1, y, Math.cos(a) * 2.1); win.rotation.y = a;
    tw.add(win);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.4), brickMat);
  wall.position.set(2.4, 1.1, 0.3); tw.add(wall);
  tw.position.set(-9.5, 0, -14.5);
  root.add(tw);
  tw.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  // Garden trees, standing stones, lavender
  const gardenSpots = [[-12, -8], [11.5, -7.5], [12, -17.5], [-3.5, -18.5], [4.5, -18.8], [-12.5, -18]];
  for (const [x, z] of gardenSpots) { const t = M.tree(r, 1.1); t.position.set(x, 0, z); root.add(t); }
  for (const [x, z] of [[-11, -5.8], [11, -5.6], [-4.2, -16.4], [3.4, -16.6]]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6 + r(), 0.5), M.mat('#c99a80'));
    st.position.set(x, 0.8, z); st.rotation.set(0, r() * 2, (r() - 0.5) * 0.2); st.castShadow = true;
    root.add(st);
  }
  for (let i = 0; i < 26; i++) {
    const x = -12.5 + r() * 25, z = -18.5 + r() * 13;
    if (path.distTo(x, z) < 1.8 || Math.hypot(x - VAULT_POS[0], z - VAULT_POS[1]) < 3) continue;
    if (PLOTS.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.8)) continue;
    if (pads.some(p => Math.hypot(p.x - x, p.z - z) < 1.3)) continue;
    if (Math.hypot(x + 9.5, z + 14.5) < 3) continue;
    const l = M.lavender(r); l.position.set(x, 0, z); root.add(l);
  }

  // ---------- Vault: Petra's shard hoard ----------
  const vault = new THREE.Group();
  vault.position.set(VAULT_POS[0], 0, VAULT_POS[1]);
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.5, 10), new THREE.MeshStandardMaterial({ map: tex('brick'), color: '#e0c0b0', roughness: 0.9 }));
  dais.position.y = 0.25; dais.receiveShadow = true; dais.castShadow = true;
  vault.add(dais);
  const shardMeshes = [];
  const colors = ['#ff9ec7', '#b38cff', '#7fead8', '#c7b8ff', '#ffc94a'];
  for (let i = 0; i < TOTAL_SHARDS; i++) {
    const a = i * 2.4, rr = 0.35 + Math.sqrt(i / TOTAL_SHARDS) * 1.45;
    const c = M.crystal(colors[i % colors.length], 0.4 + r() * 0.6, 0.15 + r() * 0.06, 0.8);
    c.position.set(Math.cos(a) * rr, 0.5, Math.sin(a) * rr);
    c.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
    vault.add(c);
    shardMeshes.push(c);
  }
  const vaultGlow = new THREE.PointLight('#e0c8ff', 14, 9, 2);
  vaultGlow.position.y = 2;
  vault.add(vaultGlow);
  root.add(vault);

  // ---------- Build pads ----------
  const padMat = new THREE.MeshStandardMaterial({ color: '#d9ccff', emissive: '#6a58b0', emissiveIntensity: 0.25, roughness: 0.6, flatShading: true });
  const ringTex = tex('ring');
  const padObjs = PADS.map(([x, z], i) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 0.22, 16), padMat);
    base.position.y = 0.11; base.receiveShadow = true;
    g.add(base);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({
      map: ringTex, color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.24;
    g.add(ring);
    g.position.set(x, 0, z);
    base.userData.pick = { kind: 'pad', index: i };
    root.add(g);
    return { x, z, group: g, base, ring, tower: null };
  });

  // ---------- Garden plots ----------
  const soilMat = new THREE.MeshStandardMaterial({ map: tex('soil'), roughness: 1 });
  const woodMat = M.mat('#9a6a48');
  const plotObjs = PLOTS.map(([x, z], i) => {
    const g = new THREE.Group();
    const soil = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 2.1), soilMat);
    soil.position.y = 0.15; soil.receiveShadow = true;
    g.add(soil);
    for (const [dx, dz, w, d] of [[0, 1.1, 2.4, 0.2], [0, -1.1, 2.4, 0.2], [1.1, 0, 0.2, 2.4], [-1.1, 0, 0.2, 2.4]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), woodMat);
      b.position.set(dx, 0.2, dz); b.castShadow = true;
      g.add(b);
    }
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({
      map: ringTex, color: '#7fead8', transparent: true, opacity: 0.0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.33;
    g.add(ring);
    g.position.set(x, 0, z);
    soil.userData.pick = { kind: 'plot', index: i };
    root.add(g);
    return { x, z, group: g, soil, ring, seed: null, t: 0, plant: null };
  });
  // Watering can by the plots, for charm
  const canG = new THREE.Group();
  const canB = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.4, 10), M.mat('#7fb6c9', { metalness: 0.5, roughness: 0.4 }));
  canB.position.y = 0.2; canG.add(canB);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 6), M.mat('#7fb6c9', { metalness: 0.5, roughness: 0.4 }));
  spout.position.set(0.3, 0.35, 0); spout.rotation.z = -0.9; canG.add(spout);
  canG.position.set(10.8, 0, -12.8); root.add(canG);

  return { root, path, pads: padObjs, plots: plotObjs, vault, shardMeshes, vaultGlow, gate, canLid: can.userData.lid };
}
