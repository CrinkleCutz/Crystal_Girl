import * as THREE from 'three';
import { rng } from './util.js';

// Procedural painted textures. If assets/textures/manifest.json lists a name,
// the generated PNG (tools/gen_textures.mjs) replaces the canvas version once loaded.

// manifest: { name: "file.jpg" } (an array of names means "<name>.png")
let manifest = {};
export async function loadManifest() {
  try {
    const r = await fetch('assets/textures/manifest.json', { cache: 'no-cache' });
    if (r.ok) {
      const m = await r.json();
      manifest = Array.isArray(m) ? Object.fromEntries(m.map(n => [n, `${n}.png`])) : m;
    }
  } catch { /* offline or missing: procedural only */ }
}

const cache = {};
export function tex(name, repeat = 1) {
  const key = name + ':' + repeat;
  if (cache[key]) return cache[key];
  const canvas = painters[name]();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (manifest[name]) {
    new THREE.TextureLoader().load(`assets/textures/${manifest[name]}`, (img) => {
      t.image = img.image;
      t.needsUpdate = true;
    });
  }
  cache[key] = t;
  return t;
}

function mk(w = 256, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

const painters = {
  grass() {
    const [c, g] = mk(256);
    const r = rng(11);
    g.fillStyle = '#6f9a4a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = hsl(80 + r() * 30, 35 + r() * 20, 32 + r() * 22);
      const x = r() * 256, y = r() * 256;
      g.fillRect(x, y, 2, 3 + r() * 4);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = r() < 0.5 ? '#b9a6ff' : '#ffe08a';
      g.fillRect(r() * 256, r() * 256, 3, 3);
    }
    return c;
  },
  cobble() {
    const [c, g] = mk(256);
    const r = rng(7);
    g.fillStyle = '#5b4a52'; g.fillRect(0, 0, 256, 256);
    const rows = 8, h = 256 / rows;
    for (let y = 0; y < rows; y++) {
      let x = (y % 2) * -16;
      while (x < 256) {
        const w = 26 + r() * 22;
        const l = 58 + r() * 14;
        g.fillStyle = hsl(18 + r() * 20, 30 + r() * 15, l);
        roundRect(g, x + 2, y * h + 2, w - 4, h - 4, 7);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)';
        roundRect(g, x + 4, y * h + 3, w - 10, 5, 3); g.fill();
        x += w;
      }
    }
    return c;
  },
  brick() {
    const [c, g] = mk(256);
    const r = rng(3);
    g.fillStyle = '#7d5a52'; g.fillRect(0, 0, 256, 256);
    const rows = 10, h = 256 / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = (y % 2) * -24; x < 256; x += 48) {
        g.fillStyle = hsl(18 + r() * 14, 45 + r() * 15, 62 + r() * 12);
        g.fillRect(x + 2, y * h + 2, 44, h - 4);
        g.fillStyle = 'rgba(0,0,0,0.08)';
        g.fillRect(x + 2, y * h + h - 7, 44, 5);
      }
    }
    // ivy
    for (let i = 0; i < 160; i++) {
      g.fillStyle = hsl(110 + r() * 30, 40, 28 + r() * 14);
      const x = r() < 0.5 ? r() * 40 : 216 + r() * 40;
      g.beginPath(); g.arc(x, r() * 256, 3 + r() * 4, 0, 7); g.fill();
    }
    return c;
  },
  roof() {
    const [c, g] = mk(256);
    const r = rng(5);
    g.fillStyle = '#9a96a8'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
      for (let x = (y % 2) * -16; x < 256; x += 32) {
        g.fillStyle = hsl(240, 8, 80 + r() * 16);
        roundRect(g, x + 1, y * 32 + 1, 30, 30, 10); g.fill();
      }
    }
    return c;
  },
  facade() {
    const [c, g] = mk(256);
    const r = rng(9);
    g.fillStyle = '#e9c9a8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(120,80,60,${r() * 0.06})`;
      g.fillRect(r() * 256, r() * 256, 6, 6);
    }
    // two windows per tile, warmly lit
    for (const [x, y] of [[40, 50], [148, 50], [40, 160], [148, 160]]) {
      const lit = r() < 0.7;
      g.fillStyle = '#4a3a48'; g.fillRect(x - 4, y - 4, 76, 76);
      g.fillStyle = lit ? '#ffd27a' : '#2c3a4a'; g.fillRect(x, y, 68, 68);
      if (lit) { g.fillStyle = '#fff0b8'; g.fillRect(x + 6, y + 6, 22, 22); }
      g.fillStyle = '#4a3a48'; g.fillRect(x + 32, y, 4, 68); g.fillRect(x, y + 32, 68, 4);
      g.fillStyle = '#c96a5a'; g.fillRect(x - 8, y + 70, 84, 8);
    }
    return c;
  },
  soil() {
    const [c, g] = mk(128);
    const r = rng(13);
    g.fillStyle = '#5a3b2e'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 600; i++) {
      g.fillStyle = hsl(18 + r() * 10, 30, 18 + r() * 18);
      g.fillRect(r() * 128, r() * 128, 2 + r() * 3, 2);
    }
    for (let y = 8; y < 128; y += 22) {
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, y, 128, 5);
    }
    return c;
  },
  snow() {
    const [c, g] = mk(256);
    const r = rng(21);
    g.fillStyle = '#eef3fb'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(170,190,225,${0.1 + r() * 0.2})` : `rgba(255,255,255,${0.5 + r() * 0.5})`;
      g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 3, 0, 7); g.fill();
    }
    return c;
  },
  leafy() {
    const [c, g] = mk(256);
    const r = rng(23);
    g.fillStyle = '#8a8a44'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = hsl(50 + r() * 40, 30 + r() * 20, 30 + r() * 18);
      g.fillRect(r() * 256, r() * 256, 2, 3 + r() * 4);
    }
    for (let i = 0; i < 220; i++) {
      g.fillStyle = hsl(10 + r() * 35, 70 + r() * 20, 42 + r() * 15);
      g.save(); g.translate(r() * 256, r() * 256); g.rotate(r() * 6);
      g.beginPath(); g.ellipse(0, 0, 4 + r() * 3, 2 + r() * 1.5, 0, 0, 7); g.fill(); g.restore();
    }
    return c;
  },
  asphalt() {
    const [c, g] = mk(256);
    const r = rng(25);
    g.fillStyle = '#5c5f6e'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`;
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
    g.fillStyle = '#f4e9c8';
    for (let y = 16; y < 256; y += 64) g.fillRect(122, y, 12, 34);
    return c;
  },
  glass() {
    const [c, g] = mk(256);
    const r = rng(27);
    g.fillStyle = '#e8eef4'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const lit = r() < 0.35;
      const gr = g.createLinearGradient(0, y * 64, 0, y * 64 + 52);
      gr.addColorStop(0, lit ? '#ffe7a8' : '#9ccbe8'); gr.addColorStop(1, lit ? '#ffc870' : '#5a8fc0');
      g.fillStyle = gr; g.fillRect(x * 64 + 6, y * 64 + 8, 52, 46);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x * 64 + 10, y * 64 + 12, 10, 38);
    }
    return c;
  },
  wood() {
    const [c, g] = mk(256);
    const r = rng(29);
    g.fillStyle = '#8a5a3a'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      g.fillStyle = hsl(22 + r() * 8, 40 + r() * 10, 30 + r() * 10); g.fillRect(0, y + 1, 256, 14);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y + 14, 256, 2);
    }
    for (const [x, y] of [[44, 60], [150, 60], [44, 166], [150, 166]]) {
      g.fillStyle = '#3a2418'; g.fillRect(x - 5, y - 5, 72, 66);
      g.fillStyle = r() < 0.75 ? '#ffd27a' : '#2c3a4a'; g.fillRect(x, y, 62, 56);
      g.fillStyle = '#3a2418'; g.fillRect(x + 29, y, 4, 56); g.fillRect(x, y + 26, 62, 4);
    }
    return c;
  },
  glow() {
    const [c, g] = mk(64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  },
  ring() {
    const [c, g] = mk(128);
    g.strokeStyle = 'white'; g.lineWidth = 6;
    g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill();
    return c;
  },
};

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export const TEXTURE_NAMES = Object.keys(painters);
