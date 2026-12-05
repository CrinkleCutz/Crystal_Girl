export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// Distance from point to segment in XZ.
export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// Polyline helper: position at distance s.
export class Path {
  constructor(points) {
    this.pts = points;
    this.cum = [0];
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i];
      this.cum.push(this.cum[i - 1] + Math.hypot(bx - ax, bz - az));
    }
    this.length = this.cum[this.cum.length - 1];
  }
  at(s, out = { x: 0, z: 0, dx: 0, dz: 1 }) {
    s = clamp(s, 0, this.length);
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const [ax, az] = this.pts[i - 1], [bx, bz] = this.pts[i];
    const segLen = this.cum[i] - this.cum[i - 1];
    const t = segLen ? (s - this.cum[i - 1]) / segLen : 0;
    out.x = ax + (bx - ax) * t;
    out.z = az + (bz - az) * t;
    out.dx = (bx - ax) / segLen; out.dz = (bz - az) / segLen;
    return out;
  }
  // Closest point on the road to (x, z): { x, z, d }.
  nearest(x, z) {
    let best = null;
    for (let i = 1; i < this.pts.length; i++) {
      const [ax, az] = this.pts[i - 1], [bx, bz] = this.pts[i];
      const dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
      if (!best || d < best.d) best = { x: qx, z: qz, d };
    }
    return best;
  }
  distTo(x, z) {
    let d = Infinity;
    for (let i = 1; i < this.pts.length; i++) {
      d = Math.min(d, segDist(x, z, ...this.pts[i - 1], ...this.pts[i]));
    }
    return d;
  }
}
