// Levels: four seasons, each 11 regular waves + 1 boss wave (DEC-012).
// Difficulty rises through the year: shorter roads, fewer pads, tougher thieves.

export const LEVELS = [
  {
    id: 'spring', name: 'Blossom Village', season: 'Spring', icon: '🌸',
    blurb: 'A sleepy country village in spring. The gang is new at this.',
    pathLen: [62, 74], pads: 14, startGlimmer: 80, hpMul: 1.0, favorite: null,
  },
  {
    id: 'summer', name: 'Sunny Bay City', season: 'Summer', icon: '☀️',
    blurb: 'Hot streets, cool pools. Dashers love the heat.',
    pathLen: [58, 70], pads: 13, startGlimmer: 85, hpMul: 1.25, favorite: 'dasher',
  },
  {
    id: 'autumn', name: 'Pumpkin Hollow', season: 'Autumn', icon: '🍂',
    blurb: 'A forest town at Halloween. Lots of raccoons in costumes…',
    pathLen: [55, 66], pads: 13, startGlimmer: 90, hpMul: 1.6, favorite: 'stack',
  },
  {
    id: 'winter', name: 'Frostpeak', season: 'Winter', icon: '❄️',
    blurb: 'A snowy mountain village. The whole gang is here. Hardest!',
    pathLen: [52, 62], pads: 12, startGlimmer: 100, hpMul: 2.1, favorite: 'bruiser',
  },
];

// Wave script shared by all levels: [type, count, spacing s, start delay s].
// Scaled per level (more thieves, tighter spacing, favourite type boosted).
const SCRIPT = [
  { groups: [['sneak', 5, 1.6, 0]], hint: 'A few sneaky raccoons. Easy does it.' },
  { groups: [['sneak', 8, 1.1, 0]] },
  { groups: [['sneak', 6, 1.0, 0], ['dasher', 4, 0.8, 6]], hint: 'Dashers! Tiny, fast, rude.' },
  { groups: [['bruiser', 3, 3.0, 0], ['sneak', 6, 0.9, 2]], hint: 'Bruisers split in two when you knock them out.' },
  { groups: [['stack', 2, 4.0, 0], ['sneak', 6, 1.0, 3]], hint: 'Is that… three raccoons in a coat?' },
  { groups: [['dasher', 10, 0.55, 0], ['sneak', 6, 0.8, 4], ['stack', 2, 3, 8]] },
  { groups: [['bruiser', 6, 1.8, 0], ['dasher', 6, 0.7, 5]] },
  { groups: [['sneak', 14, 0.45, 0], ['stack', 3, 2.5, 4]], hint: 'The whole gang is coming.' },
  { groups: [['bruiser', 7, 1.4, 0], ['dasher', 10, 0.5, 3]] },
  { groups: [['stack', 4, 2.2, 0], ['bruiser', 4, 2.0, 4], ['dasher', 8, 0.5, 8]] },
  { groups: [['dasher', 16, 0.35, 0], ['bruiser', 7, 1.3, 4], ['sneak', 12, 0.5, 8]] },
];
const BOSS = [
  { groups: [['boss', 1, 0, 0], ['bruiser', 5, 1.6, 4], ['dasher', 10, 0.5, 8]], hint: 'The Big Bandit himself. Watch that sack…' },
  { groups: [['boss', 1, 0, 0], ['bruiser', 6, 1.4, 3], ['dasher', 14, 0.4, 6], ['stack', 3, 2, 10]], hint: 'The Big Bandit wants the whole vault!' },
  { groups: [['boss', 2, 10, 0], ['stack', 5, 1.8, 3], ['bruiser', 6, 1.5, 6]], hint: 'Two Big Bandits. In costumes.' },
  { groups: [['boss', 3, 7, 0], ['bruiser', 9, 1.1, 2], ['dasher', 14, 0.4, 6], ['stack', 4, 1.8, 9]], hint: 'Final heist. Hold the vault!' },
];

export function makeWaves(levelIdx, diff = { count: 1 }) {
  const L = LEVELS[levelIdx];
  const more = (1 + levelIdx * 0.12) * diff.count;   // thieves per group
  const tighter = 1 - levelIdx * 0.07;         // spacing between them
  const waves = SCRIPT.map(w => ({
    hint: w.hint,
    groups: w.groups.map(([type, n, gap, delay]) => {
      const fav = L.favorite === type ? 1.35 : 1;
      return [type, Math.max(1, Math.round(n * more * fav)), gap * tighter, delay * tighter];
    }),
  }));
  waves.push({ ...BOSS[levelIdx], boss: true });
  return waves;
}
