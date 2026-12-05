// Day/night cycle (DEC-012): one day per level, from morning before wave 1
// to midnight during the boss wave. Drives sun/moon light, sky, fog, exposure,
// street lamps, and the sky dial in the HUD.
import * as THREE from 'three';

// hour → look. Lerped between neighbours.
const KEYS = [
  [6, { top: '#5a6ab8', mid: '#f0a8b8', bot: '#ffd8b0', fog: '#c8b8d8', light: '#ffb890', li: 1.2, hemi: '#c8d0ff', hi: 0.8, exp: 0.98 }],
  [8, { top: '#6aa0e8', mid: '#b8d8f8', bot: '#ffe8d0', fog: '#c0d4ec', light: '#ffe0b8', li: 2.0, hemi: '#d8e8ff', hi: 1.0, exp: 1.02 }],
  [12, { top: '#3f8ae8', mid: '#8ec4f4', bot: '#d8ecff', fog: '#b8d4f0', light: '#fff6e8', li: 2.6, hemi: '#e0f0ff', hi: 1.15, exp: 1.05 }],
  [16.5, { top: '#4f7ed0', mid: '#c8c0d8', bot: '#ffd8a8', fog: '#d0c4c8', light: '#ffd8a0', li: 2.3, hemi: '#e0e0f8', hi: 1.05, exp: 1.05 }],
  [18.5, { top: '#3a3a78', mid: '#c87898', bot: '#ffb080', fog: '#a88aa8', light: '#ff9a6a', li: 1.4, hemi: '#c0a8d8', hi: 0.85, exp: 1.0 }],
  [20, { top: '#1c1e48', mid: '#4a3f78', bot: '#8a5a8a', fog: '#3c3668', light: '#9fb4ff', li: 0.75, hemi: '#7078b8', hi: 0.62, exp: 0.94 }],
  [24.5, { top: '#070a20', mid: '#141a40', bot: '#262c5a', fog: '#1a1e44', light: '#aac0ff', li: 0.8, hemi: '#5a64a8', hi: 0.52, exp: 0.9 }],
];
const _a = new THREE.Color(), _b = new THREE.Color();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const hourFor = (p) => 7 + 17 * p;    // p 0 → 7am, p 1 → midnight

export class Sky {
  constructor(scene, lowPower) {
    this.scene = scene;
    this.canvas = document.createElement('canvas'); this.canvas.width = 4; this.canvas.height = 256;
    this.bg = new THREE.CanvasTexture(this.canvas); this.bg.colorSpace = THREE.SRGBColorSpace;
    scene.background = this.bg;
    scene.fog = new THREE.Fog('#b8d4f0', 50, 130);
    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#4a3550', 1.1);
    scene.add(this.hemi);
    this.light = new THREE.DirectionalLight('#ffc89a', 2.4);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
    Object.assign(this.light.shadow.camera, { left: -24, right: 24, top: 26, bottom: -26, near: 1, far: 90 });
    this.light.shadow.bias = -0.0008;
    this.light.target.position.set(0, 0, 0.5);
    scene.add(this.light, this.light.target);
    this.fill = new THREE.DirectionalLight('#9ab8ff', 0.4);
    this.fill.position.set(12, 8, -10);
    scene.add(this.fill);
    this.look = {};
    this.lastDrawn = -1;
    this.hour = 7;
  }

  sample(h) {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] < h) i++;
    const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
    const t = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
    const out = {};
    for (const k in a) {
      out[k] = typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : '#' + _a.set(a[k]).lerp(_b.set(b[k]), t).getHexString();
    }
    return out;
  }

  // p: 0..1 through the level's day. Returns the hour.
  set(p, renderer) {
    const h = hourFor(p);
    this.hour = h;
    const L = this.sample(h);
    this.look = L;
    // Sun arcs east → west from 6:00 to 19:30; the moon rises at 19:00.
    const sunA = Math.PI * (h - 6) / 13.5, moonA = Math.PI * (h - 19) / 11;
    const sunUp = smooth(19.2, 18.2, h);            // 1 by day, 0 by night
    const sd = new THREE.Vector3(Math.cos(sunA), Math.max(0.15, Math.sin(sunA)), 0.5).normalize();
    const md = new THREE.Vector3(Math.cos(moonA), Math.max(0.25, Math.sin(moonA)), 0.4).normalize();
    const dir = md.lerp(sd, sunUp).normalize();
    this.light.position.copy(dir.multiplyScalar(40)).add(this.light.target.position);
    this.light.color.set(L.light);
    this.light.intensity = L.li;
    this.hemi.color.set(L.hemi);
    this.hemi.intensity = L.hi;
    this.scene.fog.color.set(L.fog);
    renderer.toneMappingExposure = L.exp;
    if (Math.abs(h - this.lastDrawn) > 0.03) {
      this.lastDrawn = h;
      const g = this.canvas.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, L.top); gr.addColorStop(0.55, L.mid); gr.addColorStop(1, L.bot);
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
      this.bg.needsUpdate = true;
    }
    return h;
  }

  get night() { return smooth(17.8, 20.5, this.hour); }   // 0 day → 1 night (lamps on)
}

// Words for the HUD sky dial.
export function timeWord(h) {
  if (h < 10.5) return 'Morning';
  if (h < 13.5) return 'Noon';
  if (h < 17.5) return 'Afternoon';
  if (h < 20) return 'Evening';
  return 'Night';
}
