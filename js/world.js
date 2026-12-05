import * as THREE from 'three';
import { PLOTS, VAULT_POS, TOTAL_SHARDS } from './config.js';
import { Path, rng } from './util.js';
import { tex } from './textures.js';
import { GARDEN_EDGE } from './levelgen.js';
import { THEMES, makeProp } from './themes.js';
import * as M from './models.js';

export const BOUNDS = { minX: -13, maxX: 13, minZ: -19, maxZ: 20 };
const ROAD_W = 2.3;

// Build a level's world from a generated layout and a season theme (DEC-012).
export function buildWorld(scene, layout, themeId) {
  const T = THEMES[themeId];
  const r = rng(layout.seed * 31 + 17);
  const root = new THREE.Group();
  scene.add(root);
  const PATH = layout.path;
  const path = new Path(PATH);
  const nightLights = [];   // things that light up after sunset
  const lightSpots = [];    // pools of practical light at night: {x, z, r} (lamps, porches). Raccoons inside them light up.
  const scenery = [];       // trees/buildings/props/backdrop: may be hidden if they block the camera's view of the road (R12)
  const poolTex = tex('glow');
  const poolColor = T.poolColor || '#ffc77a';
  // A warm pool of light on the ground. Additive, so it brightens what's under it only after dark.
  const lightPool = (x, z, rad, k, parent = root) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rad * 2, rad * 2), new THREE.MeshBasicMaterial({
      map: poolTex, color: poolColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z); m.renderOrder = 1;
    parent.add(m);
    nightLights.push({ pool: m, k });
    return m;
  };

  // ---------- Ground ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ map: tex(T.ground.tex, T.ground.repeat), color: T.ground.color, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  root.add(ground);
  if (T.plaza) {
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(28, 26),
      new THREE.MeshStandardMaterial({ map: tex(T.plaza.tex, 7), color: T.plaza.color, roughness: 0.95 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.01, 8.4); plaza.receiveShadow = true;
    root.add(plaza);
  }

  // ---------- Road ----------
  const roadMat = new THREE.MeshStandardMaterial({ map: tex(T.road.tex, 1), color: T.road.color, roughness: 0.9 });
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i];
    const len = Math.hypot(bx - ax, bz - az);
    const m = roadMat.clone(); m.map = tex(T.road.tex, 1).clone(); m.map.needsUpdate = true;
    m.map.repeat.set(1, len / ROAD_W);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W, 0.08, len), m);
    seg.position.set((ax + bx) / 2, 0.04, (az + bz) / 2);
    seg.rotation.y = Math.atan2(bx - ax, bz - az);
    seg.receiveShadow = true;
    root.add(seg);
    const joint = new THREE.Mesh(new THREE.CylinderGeometry(ROAD_W / 2, ROAD_W / 2, 0.08, 16), roadMat);
    joint.position.set(bx, 0.04, bz); joint.receiveShadow = true;
    root.add(joint);
  }
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#ffd0e6', transparent: true, opacity: 0.35 });
  for (let s = 2; s < path.length - 2; s += 3) {
    const p = path.at(s);
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 3), arrowMat);
    a.rotation.x = Math.PI / 2; a.rotation.z = -Math.atan2(p.dx, p.dz);
    a.position.set(p.x, 0.1, p.z); a.scale.set(1, 1, 0.2);
    root.add(a);
  }

  // ---------- City gate (thieves enter and escape here) ----------
  const [sx, sz] = PATH[0];
  const gate = new THREE.Group();
  for (const dx of [-1.6, 1.6]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 0.5), new THREE.MeshStandardMaterial({ map: tex('brick'), roughness: 0.9 }));
    p.position.set(dx, 1.3, 0); gate.add(p);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.5, 0.25), M.mat('#3b2a5c'));
  sign.position.y = 2.7; gate.add(sign);
  gate.position.set(sx, 0, sz - 0.5);
  root.add(gate);
  const canX = sx + (sx > 8 ? -2.2 : 2.2);
  const can = M.trashCan(); can.position.set(canX, 0, sz - 1.2); root.add(can);

  // ---------- Space bookkeeping: nothing may sit on the road, pads or move spots ----------
  const pads = layout.pads.map(([x, z]) => ({ x, z }));
  const spotsXZ = layout.spots.map(([x, z]) => ({ x, z }));
  const placed = [];
  const free = (x, z, rad, opts = {}) =>
    path.distTo(x, z) >= ROAD_W / 2 + rad + 0.4 &&
    pads.every(p => Math.hypot(p.x - x, p.z - z) >= 1.5 + rad) &&
    spotsXZ.every(p => Math.hypot(p.x - x, p.z - z) >= 1.3 + rad) &&
    !(Math.abs(x - sx) < 3 && z > 16) && !(Math.abs(x - canX) < 1.2 && z > 17) &&
    placed.every(p => Math.hypot(p[0] - x, p[1] - z) >= p[2] + rad + (opts.gap ?? 0.3));
  const occupy = (x, z, rad) => placed.push([x, z, rad]);
  const nearPad = (x, z, d) => pads.some(p => Math.hypot(p.x - x, p.z - z) < d) || spotsXZ.some(p => Math.hypot(p.x - x, p.z - z) < d);

  // ---------- Street lamps: every stretch of road gets a pool of light at night ----------
  // Spaced so pools (radius LAMP_R) overlap along the road; alternate sides; nudge along the
  // road to dodge pads, move spots and the gate. Inside the garden the vault's glow does the job.
  const LAMP_R = 3.6, LAMP_STEP = 6.2;
  for (let s = 2.5, k = 0; s < path.length - 4; s += LAMP_STEP, k++) {
    let done = false;
    for (const ds of [0, 1, -1, 2, -2]) for (const side of (k % 2 ? [1, -1] : [-1, 1])) {
      if (done) break;
      const p = path.at(Math.min(path.length - 1, Math.max(0, s + ds)));
      const lx = p.x + p.dz * side * 1.6, lz = p.z - p.dx * side * 1.6;
      if (lz < GARDEN_EDGE + 0.8 || nearPad(lx, lz, 1.4) || path.distTo(lx, lz) < ROAD_W / 2 + 0.25) continue;
      if (Math.abs(lx - sx) < 2.2 && lz > 17) continue;
      const l = M.lamp(); l.position.set(lx, 0, lz); root.add(l);
      nightLights.push({ lamp: l });
      occupy(lx, lz, 0.4);
      // the pool sits between the lamp and the road centre, so it lights the road
      const px = lx - p.dz * side * 0.8, pz = lz + p.dx * side * 0.8;
      lightPool(px, pz, LAMP_R, 0.62);
      lightSpots.push({ x: px, z: pz, r: LAMP_R });
      done = true;
    }
  }

  // Front door on the side of each house that faces the road (villagers live here), and, if the
  // house is close to the road, a porch light with a pool of light in front of the door.
  const homes = [];
  const doorMat = M.mat('#5a3a2a');
  const addDoor = (b, x, z, w, d) => {
    const near = path.nearest(x, z);
    b.updateMatrixWorld();
    // which of the house's four faces points most toward the road?
    let best = null;
    for (const [lx, lz, half] of [[1, 0, w / 2], [-1, 0, w / 2], [0, 1, d / 2], [0, -1, d / 2]]) {
      const dir = new THREE.Vector3(lx, 0, lz).applyQuaternion(b.quaternion);
      const dot = dir.x * (near.x - x) + dir.z * (near.z - z);
      if (!best || dot > best.dot) best = { dot, lx, lz, half };
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(best.lz ? 0.7 : 0.08, 1.1, best.lx ? 0.7 : 0.08), doorMat);
    door.position.set(best.lx * (best.half + 0.02), 0.55, best.lz * (best.half + 0.02));
    b.add(door);
    const out = new THREE.Vector3(best.lx, 0, best.lz).applyQuaternion(b.quaternion);
    homes.push({ x, z, house: b, doorX: x + out.x * (best.half + 0.15), doorZ: z + out.z * (best.half + 0.15), outX: out.x, outZ: out.z, roadDist: near.d });
    if (near.d > Math.max(w, d) / 2 + 4) return;
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), porchMat);
    lantern.position.set(best.lx * (best.half + 0.12) + (best.lz ? 0.45 : 0), 1.35, best.lz * (best.half + 0.12) + (best.lx ? 0.45 : 0));
    b.add(lantern);
    const pool = lightPool(best.lx * (best.half + 1.2), best.lz * (best.half + 1.2), 2.5, 0.5, b);
    pool.position.y = 0.11;
    pool.rotation.set(-Math.PI / 2, 0, 0);
    const wp = new THREE.Vector3(); pool.getWorldPosition(wp);
    lightSpots.push({ x: wp.x, z: wp.z, r: 2.5 });
  };
  const porchMat = M.mat('#fff0b8', { emissive: '#ffc76a', emissiveIntensity: 0.15 }).clone();
  nightLights.push({ mat: porchMat, on: 2.4 });

  // ---------- City: buildings, trees, props ----------
  for (let z = GARDEN_EDGE + 1.8; z <= 18.5; z += 2.6) {
    for (let x = -12; x <= 12; x += 2.6) {
      const w = 1.8 + r() * 0.8, d = 1.8 + r() * 0.8;
      const jx = x + (r() - 0.5) * 0.5, jz = z + (r() - 0.5) * 0.5;
      const rad = Math.max(w, d) * 0.6;
      if (!free(jx, jz, rad)) continue;
      const roll = r();
      if (roll > T.density + T.treeChance) continue;
      if (roll > T.density) {
        const t = M.tree(r, 0.7, T.trees[(r() * T.trees.length) | 0]);
        t.position.set(jx, 0, jz); root.add(t); scenery.push(t);
      } else {
        // keep buildings low next to pads so they never hide a pad from the camera
        let h = T.height[0] + r() * (T.height[1] - T.height[0]) + (Math.abs(x) > 9 ? 1.2 : 0);
        if (nearPad(jx, jz, 4.5)) h = Math.min(h, 2.4);
        const b = M.building(r, w, d, h, T.style, T.palette);
        b.position.set(jx, 0, jz);
        b.rotation.y = ((r() * 4) | 0) * Math.PI / 2;
        root.add(b); scenery.push(b);
        addDoor(b, jx, jz, w, d);
      }
      occupy(jx, jz, rad);
    }
  }
  // themed props in the gaps
  const propBag = T.props.flatMap(([n, w]) => Array(w).fill(n));
  for (let i = 0, n = 0; i < 400 && n < 16; i++) {
    const name = propBag[(r() * propBag.length) | 0];
    const x = -12 + r() * 24, z = GARDEN_EDGE + 1.6 + r() * 17;
    const { obj, rad } = makeProp(name, r);
    if (!free(x, z, rad, { gap: 0.2 })) continue;
    obj.position.set(x, 0, z); root.add(obj); occupy(x, z, rad); n++; scenery.push(obj);
    if (obj.userData.nightMat) nightLights.push({ mat: obj.userData.nightMat, on: 2.2 });
    if (obj.userData.nightMats) obj.userData.nightMats.forEach(m => nightLights.push({ mat: m, on: 1.6 }));
  }
  // ---------- Backdrop beyond the board ----------
  buildBackdrop(root, T, r, scenery);

  // ---------- The secret garden ----------
  const ax = layout.archX;
  const hedgeMat = M.mat(T.hedge);
  for (let x = -13; x <= 13; x += 1.3) {
    if (Math.abs(x - ax) < 1.7) continue;
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), hedgeMat);
    h.position.set(x, 0.55, GARDEN_EDGE - 0.4); h.scale.set(1, 0.8, 0.8);
    h.castShadow = true;
    root.add(h);
    if (T === THEMES.winter) { const sn = new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), M.mat('#f6f9ff')); sn.position.set(x, 0.95, GARDEN_EDGE - 0.4); sn.scale.y = 0.45; root.add(sn); }
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.18, 6, 16, Math.PI), M.mat('#6b8a4c'));
  arch.position.set(ax, 0, GARDEN_EDGE - 0.4); arch.castShadow = true;
  root.add(arch);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), M.mat(T.archFlowers[i % 2]));
    fl.position.set(ax + Math.cos(a) * 1.5, Math.sin(a) * 1.5, GARDEN_EDGE - 0.25);
    root.add(fl);
  }

  // Petra's tower (after refs: warm stone, violet roof)
  const tw = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({ map: tex('brick', 2), roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 7, 12), brickMat);
  body.position.y = 3.5; tw.add(body);
  const roofM = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.4, 12), new THREE.MeshStandardMaterial({ map: tex('roof', 3), color: '#9484f0', roughness: 0.8, flatShading: true }));
  roofM.position.y = 8.7; tw.add(roofM);
  if (T === THEMES.winter) { const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.6, 12), M.mat('#f6f9ff')); cap.position.y = 9.6; tw.add(cap); }
  const winMat = M.mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 1.2 });
  for (const [a, y] of [[0.4, 2.2], [0.9, 5], [-0.3, 4]]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.2), winMat);
    win.position.set(Math.sin(a) * 2.1, y, Math.cos(a) * 2.1); win.rotation.y = a;
    tw.add(win);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.4), brickMat);
  wall.position.set(2.4, 1.1, 0.3); tw.add(wall);
  tw.position.set(-9.5, 0, -14.5);
  root.add(tw);
  tw.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  // Garden scenery, themed
  const gfree = (x, z, rad) => path.distTo(x, z) >= ROAD_W / 2 + rad + 0.3 &&
    Math.hypot(x - VAULT_POS[0], z - VAULT_POS[1]) > 2.8 + rad &&
    PLOTS.every(([px, pz]) => Math.hypot(px - x, pz - z) > 1.7 + rad) &&
    Math.hypot(x + 9.5, z + 14.5) > 2.8 + rad &&
    nearPad(x, z, 1.5 + rad) === false &&
    placed.every(p => Math.hypot(p[0] - x, p[1] - z) >= p[2] + rad);
  for (const [x, z] of [[-12, -8], [11.5, -7.5], [12, -17.5], [-3.5, -18.5], [4.5, -18.8], [-12.5, -18]]) {
    const kind = T.garden[2];
    if (!gfree(x, z, 1.2)) continue;
    const t = M.tree(r, 1.1, kind); t.position.set(x, 0, z); root.add(t); occupy(x, z, 1.2); scenery.push(t);
  }
  for (let i = 0; i < 60; i++) {
    const x = -12.5 + r() * 25, z = -18.5 + r() * 13.4;
    const name = T.garden[(r() * 2) | 0];
    const { obj, rad } = makeProp(name, r);
    if (!gfree(x, z, rad)) continue;
    obj.position.set(x, 0, z); root.add(obj); occupy(x, z, rad); scenery.push(obj);
    if (obj.userData.nightMat) nightLights.push({ mat: obj.userData.nightMat, on: 2.2 });
  }

  // ---------- Vault: Petra's shard hoard ----------
  const vault = new THREE.Group();
  vault.position.set(VAULT_POS[0], 0, VAULT_POS[1]);
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.5, 10), new THREE.MeshStandardMaterial({ map: tex('brick'), color: '#e0c0b0', roughness: 0.9 }));
  dais.position.y = 0.25; dais.receiveShadow = true; dais.castShadow = true;
  vault.add(dais);
  const shardMeshes = [];
  const colors = ['#ff9ec7', '#b38cff', '#7fead8', '#c7b8ff', '#ffc94a'];
  const vr = rng(42);
  for (let i = 0; i < TOTAL_SHARDS; i++) {
    const a = i * 2.4, rr = 0.35 + Math.sqrt(i / TOTAL_SHARDS) * 1.45;
    const c = M.crystal(colors[i % colors.length], 0.4 + vr() * 0.6, 0.15 + vr() * 0.06, 0.8);
    c.position.set(Math.cos(a) * rr, 0.5, Math.sin(a) * rr);
    c.rotation.set((vr() - 0.5) * 0.6, vr() * 3, (vr() - 0.5) * 0.6);
    vault.add(c);
    shardMeshes.push(c);
  }
  const vaultGlow = new THREE.PointLight('#e0c8ff', 14, 9, 2);
  vaultGlow.position.y = 2;
  vault.add(vaultGlow);
  root.add(vault);

  // ---------- Pads (+ ghost "move spots" shown before wave 1) ----------
  const padMat = new THREE.MeshStandardMaterial({ color: '#d9ccff', emissive: '#6a58b0', emissiveIntensity: 0.25, roughness: 0.6, flatShading: true });
  const ringTex = tex('ring');
  const padObjs = layout.pads.map(([x, z], i) => {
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
    return { x, z, group: g, base, ring, tower: null, moved: false };
  });
  const spotObjs = layout.spots.map(([x, z], i) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), new THREE.MeshBasicMaterial({
      map: tex('glow'), color: '#7fead8', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({
      map: ringTex, color: '#c4fff6', transparent: true, opacity: 0.9, depthWrite: false }));
    edge.position.z = 0.01; m.add(edge);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.12, z);
    m.visible = false;
    m.userData.pick = { kind: 'spot', index: i };
    root.add(m);
    return { x, z, mesh: m, taken: false };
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
  const canG = new THREE.Group();
  const canB = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.4, 10), M.mat('#7fb6c9', { metalness: 0.5, roughness: 0.4 }));
  canB.position.y = 0.2; canG.add(canB);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 6), M.mat('#7fb6c9', { metalness: 0.5, roughness: 0.4 }));
  spout.position.set(0.3, 0.35, 0); spout.rotation.z = -0.9; canG.add(spout);
  canG.position.set(10.8, 0, -12.8); root.add(canG);

  // ---------- Weather ----------
  const weather = makeWeather(T.weather, r);
  root.add(weather.points);

  // Can a villager or animal stand here? Not inside buildings/trees/props, the tower, vault, plots
  // or on a pad; inside the board. (The road is fine: it's a street.)
  const walkable = (x, z, rad = 0.35) =>
    Math.abs(x) < 12.6 && z > -18.6 && z < 19.2 &&
    placed.every(p => Math.hypot(p[0] - x, p[1] - z) >= p[2] * 0.85 + rad) &&
    pads.every(p => Math.hypot(p.x - x, p.z - z) >= 1.15 + rad) &&
    Math.hypot(x - VAULT_POS[0], z - VAULT_POS[1]) > 2.5 + rad &&
    PLOTS.every(([px, pz]) => Math.abs(px - x) > 1.3 + rad || Math.abs(pz - z) > 1.3 + rad) &&
    Math.hypot(x + 9.5, z + 14.5) > 2.5 + rad && !(x > -8.7 && x < -5.4 && z > -15.6 && z < -13.1) &&
    !(Math.abs(z - (GARDEN_EDGE - 0.4)) < 0.8 + rad && Math.abs(x - layout.archX) > 1.1);   // hedge, except the arch
  const clearLine = (ax, az, bx, bz, rad) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4);
    for (let i = 1; i <= n; i++) if (!walkable(ax + (bx - ax) * i / n, az + (bz - az) * i / n, rad)) return false;
    return true;
  };

  return {
    root, path, pads: padObjs, homes, walkable, clearLine, spots: spotObjs, plots: plotObjs, vault, shardMeshes, vaultGlow, gate,
    canLid: can.userData.lid, nightLights, lightSpots, scenery, weather, theme: T,
    clearSightlines: (camera) => clearSightlines(camera, path, scenery),
  };
}

// Board edge for the backdrop rule: scenery beyond the board must keep its whole footprint
// (not just its centre) at least BOARD_MARGIN away from it, so nothing big leans over the road.
const BOARD = { minX: -14.5, maxX: 14.5, minZ: -20.5, maxZ: 21.5 }, BOARD_MARGIN = 2;
const distToBoard = (x, z) => Math.hypot(Math.max(BOARD.minX - x, 0, x - BOARD.maxX), Math.max(BOARD.minZ - z, 0, z - BOARD.maxZ));

function buildBackdrop(root, T, r, scenery) {
  // fn builds the object and returns { obj, rad } (footprint radius); it is kept only if it clears the board
  const ring = (n, inner, outer, fn) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = inner + r() * (outer - inner);
      const x = Math.cos(a) * d * 0.75, z = 0.5 + Math.sin(a) * d;
      const made = fn(x, z);
      if (!made) continue;
      if (distToBoard(x, z) < made.rad + BOARD_MARGIN) continue;
      made.obj.position.set(x, made.y ?? 0, z); root.add(made.obj); scenery.push(made.obj);
    }
  };
  if (T.backdrop === 'hills') {
    ring(22, 40, 70, () => { const rad = 5 + r() * 6; return { obj: M.hill(r, rad, T.hillColor), rad, y: -0.2 }; });
    ring(30, 18, 30, () => ({ obj: M.tree(r, 1 + r() * 0.5, r() < 0.5 ? 'blossom' : 'round'), rad: 1.6 }));
  } else if (T.backdrop === 'sea') {
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(6, 200), M.mat('#f4e0b0', { flatShading: false }));
    sand.rotation.x = -Math.PI / 2; sand.position.set(17, 0.02, 0); root.add(sand);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(120, 200), M.waterMat());
    sea.rotation.x = -Math.PI / 2; sea.position.set(80, 0.04, 0); root.add(sea);
    for (let i = 0; i < 6; i++) { const b = M.boat(r); b.position.set(24 + r() * 30, 0, -30 + r() * 60); root.add(b); scenery.push(b); }
    for (let i = 0; i < 8; i++) { const p = M.palm(r, 1); p.position.set(15.5 + r() * 3, 0, -24 + r() * 48); root.add(p); scenery.push(p); }
    ring(24, 18, 40, (x) => x > 13 ? null : { obj: M.tree(r, 1.1, r() < 0.5 ? 'palm' : 'summer'), rad: 1.6 });
  } else if (T.backdrop === 'forest') {
    ring(90, 17, 40, () => ({ obj: M.tree(r, 1 + r() * 0.6, r() < 0.65 ? 'autumn' : 'pine'), rad: 1.7 }));
  } else if (T.backdrop === 'mountains') {
    ring(14, 38, 70, () => { const m = M.mountain(r, 14 + r() * 16, true); return { obj: m, rad: m.userData.rad }; });
    ring(60, 17, 34, () => ({ obj: M.pine(r, 1 + r() * 0.5, true), rad: 1.4 }));
  }
}

function makeWeather(W, r) {
  const n = W.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), phase = new Float32Array(n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    pos[i * 3] = -15 + r() * 30; pos[i * 3 + 1] = r() * 14; pos[i * 3 + 2] = -20 + r() * 41;
    c.set(W.colors[(r() * W.colors.length) | 0]); c.toArray(col, i * 3);
    phase[i] = r() * 6.3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: W.size, map: tex('glow'), vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false,
    blending: W.kind === 'sparkle' ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  points.frustumCulled = false;
  const update = (dt, time) => {
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      pos[k + 1] -= W.fall * dt * (0.6 + (phase[i] % 1));
      pos[k] += Math.sin(time * 0.8 + phase[i]) * dt * (W.kind === 'leaves' ? 1.2 : 0.5);
      pos[k + 2] += Math.cos(time * 0.6 + phase[i]) * dt * 0.3;
      if (pos[k + 1] < 0) pos[k + 1] += 14;
      if (pos[k + 1] > 14) pos[k + 1] -= 14;
    }
    geo.attributes.position.needsUpdate = true;
    if (W.kind === 'sparkle') points.material.opacity = 0.5 + Math.sin(time * 3) * 0.4;
  };
  return { points, update };
}

// R12 sightlines: the camera must see every bit of road at raccoon height, from the gate to the vault.
// Any scenery between the camera and the road is hidden. Runs whenever the camera is fitted
// (portrait and landscape look at the board from different sides). Returns what it hid.
const _ray = new THREE.Raycaster(), _p = new THREE.Vector3(), _dir = new THREE.Vector3(), _sph = new THREE.Sphere(), _box = new THREE.Box3();
function clearSightlines(camera, path, scenery) {
  camera.updateMatrixWorld();
  _ray.camera = camera;   // sprites need it to raycast
  // positions are only refreshed when a frame renders; a just-built world hasn't rendered yet
  if (scenery[0]) scenery[0].parent.updateMatrixWorld(true);
  for (const o of scenery) o.visible = true;
  const bounds = scenery.map(o => { _box.setFromObject(o); return _box.getBoundingSphere(new THREE.Sphere()); });
  const cam = camera.position;
  const hidden = new Set();
  for (let s = 0; s <= path.length; s += 0.6) {
    const p = path.at(Math.min(s, path.length));
    for (const off of [-0.7, 0, 0.7]) for (const y of [0.3, 1.1]) {
      _p.set(p.x + p.dz * off, y, p.z - p.dx * off);
      _dir.subVectors(_p, cam); const far = _dir.length(); _dir.divideScalar(far);
      _ray.set(cam, _dir); _ray.far = far - 0.2;
      scenery.forEach((o, i) => {
        if (hidden.has(o) || !_ray.ray.intersectsSphere(bounds[i])) return;
        if (_ray.intersectObject(o, true).length) { hidden.add(o); }
      });
    }
  }
  for (const o of hidden) o.visible = false;
  return hidden.size;
}
