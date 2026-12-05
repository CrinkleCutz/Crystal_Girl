// Procedural level layouts with fairness rules (DEC-012).
//
// Every map is built from a seed, so the same seed always gives the same map
// ("Replay this map"). A candidate layout must pass every rule below; if 40
// attempts fail, the hand-made map is used instead, so a broken map can never
// reach the player. Rules (each checked in validate()):
//
//  R1  Road length sits in the level's band (difficulty stays as designed).
//  R2  Road never runs close to itself: non-neighbouring stretches stay
//      ≥ 5.2 apart (room for a pad between them, no confusing overlaps).
//  R3  Road stays on the board, enters through the city gate and reaches the
//      vault through the garden arch, clear of the garden plots and tower.
//  R4  Every pad sits beside the road (2.35–3.3 from its centre): never on it,
//      never out of reach.
//  R5  Every pad is useful: ≥ 6 units of road within a basic crystal's range.
//  R6  Pads don't overlap each other or scenery (≥ 3.2 apart, clear of plots,
//      vault, tower, gate, hedge) and stay inside the tappable screen area.
//  R7  The road's first third has ≥ 2 pads covering it (early defence).
//  R8  The road's last quarter has ≥ 3 pads covering it (vault defence).
//  R9  Together the pads cover ≥ 75% of the road.
//  R10 Every pad has a partner within combo range (combos always possible).
//  R11 ≥ 6 free "move spots" exist so the one-time pad moves are real choices;
//      every move spot obeys R4–R6 too, so a moved pad is always useful.
//  R12 Nothing hides the road (enforced in world.js, not here): scenery beyond the board keeps
//      its whole footprint ≥ 2 units off the board (no mountain or hill leaning over the gate);
//      and after the camera is fitted, any tree/building/prop between the camera and any bit
//      of road (at raccoon height) is hidden. Re-run on every resize/rotation.

import { Path, rng } from './util.js';
import { PATH, PADS, PLOTS, VAULT_POS, COMBO_RANGE } from './config.js';
import { LEVELS } from './levels.js';

export const GARDEN_EDGE = -4.6;
const GATE_Z = 19.5;
const BASE_RANGE = 4.4;          // amethyst's range: the yardstick for "useful"
const PAD_MIN = 2.35, PAD_MAX = 3.3, PAD_GAP = 3.2;
const TOWER = [-9.5, -14.5];

function coverage(path, x, z, r = BASE_RANGE) {
  let n = 0;
  for (let s = 0; s <= path.length; s += 0.25) {
    const p = path.at(s);
    if (Math.hypot(p.x - x, p.z - z) <= r) n += 0.25;
  }
  return n;
}
// [sMin, sMax] of road within range of a pad
function coveredSpan(path, x, z, r = BASE_RANGE) {
  let a = Infinity, b = -Infinity;
  for (let s = 0; s <= path.length; s += 0.25) {
    const p = path.at(s);
    if (Math.hypot(p.x - x, p.z - z) <= r) { a = Math.min(a, s); b = Math.max(b, s); }
  }
  return [a, b];
}

function segDistSeg(a, b, c, d) {
  // min distance between two axis-aligned-ish segments, by sampling (segments are short)
  let m = Infinity;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t;
    const dx = d[0] - c[0], dz = d[1] - c[1];
    const u = Math.max(0, Math.min(1, ((px - c[0]) * dx + (pz - c[1]) * dz) / (dx * dx + dz * dz || 1)));
    m = Math.min(m, Math.hypot(px - (c[0] + dx * u), pz - (c[1] + dz * u)));
  }
  return m;
}

function blockedSpot(x, z, gateX) {
  if (x < -11 || x > 11 || z < -17.5 || z > 17.2) return true;                // tappable area (R6)
  if (Math.abs(z - GARDEN_EDGE) < 1.5) return true;                            // hedge
  if (PLOTS.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2.7)) return true; // garden plots
  if (Math.hypot(x - VAULT_POS[0], z - VAULT_POS[1]) < 3.7) return true;       // vault
  if (Math.hypot(x - TOWER[0], z - TOWER[1]) < 3.8) return true;               // Petra's tower
  if (z > 15.5 && Math.abs(x - gateX) < 4) return true;                        // gate + trash can
  return false;
}

// Road: gate at the bottom edge → serpentine through the city → garden arch → vault.
function makeRoad(r, L) {
  const k = 1 + Math.floor(r() * 3);                 // 1–3 horizontal runs
  const zs = [];
  const zTop = 15, zBot = -1.5;
  // pick k row heights, ≥ 5.6 apart, descending
  for (let tries = 0; tries < 50 && zs.length < k; tries++) {
    const z = zBot + r() * (zTop - zBot);
    if (zs.every(o => Math.abs(o - z) >= 5.6)) zs.push(z);
  }
  zs.sort((a, b) => b - a);
  // the last run ends above the garden arch, which must stay clear of plots/tower
  const ax = Math.round((-8 + r() * 10) * 2) / 2;
  const gx = Math.round((-9 + r() * 18) * 2) / 2;
  const xs = [];
  let x = gx;
  for (let i = 0; i < zs.length; i++) {
    const nx = i === zs.length - 1 ? ax : Math.round((-9.5 + r() * 19) * 2) / 2;
    if (Math.abs(nx - x) < 6) return null;
    xs.push(nx); x = nx;
  }
  if (!zs.length && Math.abs(gx - ax) > 0.01) return null;
  const zg = -8.6 - r() * 1.0;                       // where the garden path turns toward the vault
  const pts = [[gx, GATE_Z]];
  let cx = gx;
  for (let i = 0; i < zs.length; i++) { pts.push([cx, zs[i]]); cx = xs[i]; pts.push([cx, zs[i]]); }
  pts.push([cx, GARDEN_EDGE]);
  if (Math.abs(cx) > 0.01) { pts.push([cx, zg]); pts.push([0, zg]); }
  pts.push([0, -12.4]);
  // drop duplicate / collinear points
  const clean = [];
  for (const p of pts) {
    const q = clean[clean.length - 1];
    if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01) continue;
    clean.push(p);
  }
  for (let i = clean.length - 2; i > 0; i--) {
    const [a, b, c] = [clean[i - 1], clean[i], clean[i + 1]];
    if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) clean.splice(i, 1);
  }
  return { pts: clean, gateX: gx, archX: ax };
}

function choosePads(r, path, gateX, n) {
  const cands = [];
  for (let x = -11; x <= 11; x += 0.5) {
    for (let z = -17.5; z <= 17.5; z += 0.5) {
      if (blockedSpot(x, z, gateX)) continue;
      const d = path.distTo(x, z);
      if (d < PAD_MIN || d > PAD_MAX) continue;
      const cov = coverage(path, x, z);
      if (cov < 6) continue;
      cands.push({ x, z, cov, span: coveredSpan(path, x, z), score: cov + r() * 4 });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const chosen = [];
  const ok = (c) => chosen.every(p => Math.hypot(p.x - c.x, p.z - c.z) >= PAD_GAP);
  const L = path.length;
  const take = (filter, count) => {
    let got = 0;
    for (const c of cands) { if (got >= count || chosen.length >= n) break; if (filter(c) && ok(c)) { chosen.push(c); got++; } }
  };
  take(c => c.span[1] >= L * 0.75, 3);               // R8: vault defence first
  take(c => c.span[0] <= L * 0.33, 2);               // R7: early defence
  // then spread the rest along the road: best pad per stretch, then best overall
  for (let k = 0; k < 6; k++) take(c => c.span[0] <= L * (k + 1) / 6 && c.span[1] >= L * k / 6, 1);
  take(() => true, n);
  // move spots: the remaining good candidates, thinned out
  const spots = [];
  for (const c of cands) {
    if (chosen.some(p => Math.hypot(p.x - c.x, p.z - c.z) < PAD_GAP)) continue;
    if (spots.some(p => Math.hypot(p.x - c.x, p.z - c.z) < 2.4)) continue;
    spots.push(c);
  }
  return { pads: chosen, spots };
}

export function validate(layout, levelIdx) {
  const L = LEVELS[levelIdx];
  const path = new Path(layout.path);
  const fails = [];
  const len = path.length;
  if (len < L.pathLen[0] || len > L.pathLen[1]) fails.push(`R1 length ${len.toFixed(1)}`);
  const P = layout.path;
  for (let i = 0; i < P.length - 1; i++) {
    for (let j = i + 2; j < P.length - 1; j++) {
      if (segDistSeg(P[i], P[i + 1], P[j], P[j + 1]) < 5.2) { fails.push(`R2 segments ${i}/${j}`); break; }
    }
  }
  for (const [x, z] of P) if (x < -10.5 || x > 10.5 || z > GATE_Z + 0.01 || z < -12.5) fails.push('R3 off board');
  for (let s = 0; s <= len; s += 0.5) {
    const p = path.at(s);
    if (PLOTS.some(([px, pz]) => Math.hypot(px - p.x, pz - p.z) < 2.4) || Math.hypot(p.x - TOWER[0], p.z - TOWER[1]) < 3.6) { fails.push('R3 crosses garden'); break; }
  }
  const pads = layout.pads;
  if (pads.length !== L.pads) fails.push(`pads ${pads.length}/${L.pads}`);
  const all = [...pads, ...layout.spots];
  for (const [x, z] of all) {
    const d = path.distTo(x, z);
    if (d < PAD_MIN - 1e-6 || d > PAD_MAX + 1e-6) { fails.push(`R4 pad dist ${d.toFixed(2)}`); break; }
    if (coverage(path, x, z) < 6) { fails.push('R5 useless pad'); break; }
    if (blockedSpot(x, z, layout.gateX)) { fails.push('R6 blocked'); break; }
  }
  for (let i = 0; i < pads.length; i++) for (let j = i + 1; j < pads.length; j++) {
    if (Math.hypot(pads[i][0] - pads[j][0], pads[i][1] - pads[j][1]) < PAD_GAP) fails.push('R6 overlap');
  }
  const spans = pads.map(([x, z]) => coveredSpan(path, x, z));
  if (spans.filter(([a]) => a <= len / 3).length < 2) fails.push('R7 early');
  if (spans.filter(([, b]) => b >= len * 0.75).length < 3) fails.push('R8 vault');
  let covered = 0;
  for (let s = 0; s <= len; s += 0.5) {
    const p = path.at(s);
    if (pads.some(([x, z]) => Math.hypot(x - p.x, z - p.z) <= BASE_RANGE)) covered += 0.5;
  }
  if (covered / len < 0.75) fails.push(`R9 coverage ${(covered / len * 100).toFixed(0)}%`);
  for (let i = 0; i < pads.length; i++) {
    if (!pads.some((q, j) => j !== i && Math.hypot(q[0] - pads[i][0], q[1] - pads[i][1]) <= COMBO_RANGE)) { fails.push('R10 lonely pad'); break; }
  }
  if (layout.spots.length < 6) fails.push(`R11 spots ${layout.spots.length}`);
  return { ok: !fails.length, fails, length: len, coverage: covered / len };
}

export const genStats = {};
// Cheap road checks (R1–R3) in a tight loop, so the slow pad rules only see good roads.
function roadFor(r, L) {
  for (let t = 0; t < 4000; t++) {
    const road = makeRoad(r, L);
    if (!road) continue;
    const path = new Path(road.pts);
    if (path.length < L.pathLen[0] || path.length > L.pathLen[1]) continue;
    const P = road.pts;
    let bad = false;
    for (let i = 0; i < P.length - 1 && !bad; i++) {
      for (let j = i + 2; j < P.length - 1; j++) if (segDistSeg(P[i], P[i + 1], P[j], P[j + 1]) < 5.2) { bad = true; break; }
    }
    if (!bad) return { road, path };
  }
  return null;
} // rule-failure counts, for tuning (see tools / NOTES)
export function generateLayout(levelIdx, seed) {
  const r = rng(seed * 7919 + levelIdx * 104729);
  const L = LEVELS[levelIdx];
  let attempts = 0;
  for (; attempts < 40; attempts++) {
    const got = roadFor(r, L);
    if (!got) { genStats.road = (genStats.road || 0) + 1; continue; }
    const { road, path } = got;
    const { pads, spots } = choosePads(r, path, road.gateX, L.pads);
    const layout = {
      seed, levelIdx, path: road.pts, gateX: road.gateX, archX: road.archX,
      pads: pads.map(p => [p.x, p.z]), spots: spots.slice(0, 26).map(p => [p.x, p.z]),
    };
    const v = validate(layout, levelIdx);
    if (v.ok) return { ...layout, attempts: attempts + 1, report: v, fallback: false };
    for (const f of v.fails) { const k = f.split(' ').slice(0, 2).join(' '); genStats[k] = (genStats[k] || 0) + 1; }
  }
  // Safety net: the hand-made map (trimmed to this level's pad count).
  const path = new Path(PATH);
  const { spots } = choosePads(rng(seed), path, PATH[0][0], 0);
  return {
    seed, levelIdx, path: PATH, gateX: PATH[0][0], archX: -6,
    pads: PADS.slice(0, L.pads), spots: spots.filter(s => PADS.every(p => Math.hypot(p[0] - s.x, p[1] - s.z) >= PAD_GAP)).slice(0, 26).map(p => [p.x, p.z]),
    attempts, report: { ok: true, fails: ['fallback'] }, fallback: true,
  };
}
