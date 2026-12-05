// Season themes: colours, buildings, scenery and weather per level (DEC-012).
import * as M from './models.js';

export const THEMES = {
  spring: {
    ground: { tex: 'grass', color: '#c8f0a0', repeat: 46 },
    plaza: null,                                   // rural: open meadow, no paving
    road: { tex: 'cobble', color: '#f4dcb8' },
    hedge: '#4f8a4a', archFlowers: ['#ff9ec7', '#ffffff'],
    style: 'cottage', density: 0.45, height: [1.6, 2.6],
    palette: { walls: ['#ffffff', '#fff4e0', '#ffe8ee', '#eef8e8'], roofs: ['#e8848a', '#f0a060', '#8ab8e8', '#b8a0f0'] },
    trees: ['blossom', 'round', 'blossom'], treeChance: 0.32,
    props: [['flowerBed', 3], ['fence', 2], ['sheep', 2], ['haybale', 1]],
    garden: ['lavender', 'flowerBed', 'blossom'],
    backdrop: 'hills', hillColor: '#7fbf5a',
    weather: { kind: 'petals', colors: ['#ffc4dc', '#ffffff', '#ffb0d0'], count: 110, fall: 0.6, size: 0.55 },
    lampsAt: 9,
  },
  summer: {
    ground: { tex: 'grass', color: '#d0ff98', repeat: 46 },
    plaza: { tex: 'cobble', color: '#e6e2e8' },
    road: { tex: 'asphalt', color: '#ffffff' },
    hedge: '#3f8a3a', archFlowers: ['#ffd34a', '#ff6a8a'],
    style: 'modern', density: 0.78, height: [2.6, 6.2],
    palette: { walls: ['#ffffff', '#e8f4ff', '#fff0e0', '#e0fff4'], roofs: ['#c9ced8', '#e8e0d8', '#b8c4d8'] },
    trees: ['palm', 'summer'], treeChance: 0.22,
    props: [['pool', 2], ['umbrella', 2], ['fountain', 1]],
    garden: ['sunflower', 'summer', 'lavender'],
    backdrop: 'sea',
    weather: { kind: 'sparkle', colors: ['#fffbe0', '#ffffff'], count: 40, fall: -0.15, size: 0.4 },
    lampsAt: 4,
  },
  autumn: {
    ground: { tex: 'leafy', color: '#ffffff', repeat: 46 },
    plaza: null,                                   // forest town: leafy ground, cobbled lane
    road: { tex: 'cobble', color: '#ffe0b0' },
    hedge: '#8a6a2a', archFlowers: ['#f08a24', '#d9532b'],
    style: 'cottage', density: 0.6, height: [1.8, 3.2],
    palette: { walls: ['#f4e4cc', '#e8d0b0', '#f8eadc', '#e0c8a8'], roofs: ['#a84a2a', '#7a4a3a', '#c8742c', '#6a5a4a'] },
    trees: ['autumn', 'autumn', 'pine'], treeChance: 0.38,
    props: [['pumpkin', 4], ['haybale', 2], ['leafPile', 2], ['scarecrow', 1]],
    garden: ['pumpkin', 'leafPile', 'autumn'],
    backdrop: 'forest',
    weather: { kind: 'leaves', colors: ['#e8742c', '#d9532b', '#f0a63a', '#b8462a'], count: 120, fall: 0.9, size: 0.6 },
    lampsAt: 12,
  },
  winter: {
    ground: { tex: 'snow', color: '#ffffff', repeat: 40 },
    plaza: { tex: 'snow', color: '#dce6f4' },
    road: { tex: 'cobble', color: '#c8d0e8' },
    hedge: '#3a6a58', archFlowers: ['#e03a4a', '#ffd36b'],
    style: 'chalet', density: 0.55, height: [1.8, 2.8],
    palette: { walls: ['#c8a080', '#b88a68', '#d8b090', '#a87858'], roofs: ['#7a3a3a', '#4a5a7a', '#6a4a3a'] },
    trees: ['snowpine', 'snowpine', 'pine'], treeChance: 0.42,
    props: [['snowman', 2], ['candyCane', 2], ['skis', 1], ['frozenPond', 1], ['xmasTree', 1]],
    garden: ['snowman', 'candyCane', 'snowpine'],
    backdrop: 'mountains',
    weather: { kind: 'snow', colors: ['#ffffff', '#e8f0ff'], count: 200, fall: 1.4, size: 0.5 },
    lampsAt: 6,
  },
};

// Build one prop by name. Returns { obj, rad } (rad = footprint radius).
export function makeProp(name, r) {
  switch (name) {
    case 'flowerBed': return { obj: M.flowerBed(r), rad: 1.0 };
    case 'fence': { const f = M.fence(3); f.rotation.y = ((r() * 2) | 0) * Math.PI / 2; return { obj: f, rad: 1.6 }; }
    case 'sheep': return { obj: M.sheep(r), rad: 0.7 };
    case 'haybale': return { obj: M.haybale(), rad: 0.7 };
    case 'pool': { const w = 2.4 + r(), d = 1.6 + r() * 0.6; const p = M.pool(w, d); p.rotation.y = ((r() * 2) | 0) * Math.PI / 2; return { obj: p, rad: Math.max(w, d) / 2 + 0.3 }; }
    case 'umbrella': return { obj: M.umbrella(r), rad: 1.1 };
    case 'fountain': return { obj: M.fountain(), rad: 1.4 };
    case 'pumpkin': return { obj: M.pumpkin(r), rad: 0.6 };
    case 'leafPile': return { obj: M.leafPile(r), rad: 0.7 };
    case 'scarecrow': return { obj: M.scarecrow(), rad: 0.9 };
    case 'snowman': return { obj: M.snowman(r), rad: 0.7 };
    case 'candyCane': return { obj: M.candyCane(r), rad: 0.4 };
    case 'skis': return { obj: M.skis(r), rad: 0.6 };
    case 'frozenPond': { const w = 3 + r() * 1.5, d = 2.2 + r(); return { obj: M.frozenPond(w, d), rad: Math.max(w, d) / 2 + 0.2 }; }
    case 'xmasTree': return { obj: M.xmasTree(r), rad: 1.4 };
    case 'sunflower': return { obj: M.sunflower(r), rad: 0.4 };
    case 'lavender': return { obj: M.lavender(r), rad: 0.4 };
    default: return { obj: M.tree(r, 0.9, name), rad: 1.2 };   // tree kinds
  }
}
