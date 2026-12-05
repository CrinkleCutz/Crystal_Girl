// All tunable numbers live here so balancing never means hunting through logic.

export const TOTAL_SHARDS = 20;
export const START_GLIMMER = 70;
export const WAVE_GAP = 18;          // seconds between waves (auto start)
export const EARLY_CALL_BONUS = 2;   // glimmer per second skipped
export const SATCHEL_SIZE = 4;
// Crystal Girl's powers: tap Petra to open her menu (DEC-010).
export const ABILITIES = {
  freeze: { name: 'Freeze Bomb', icon: '❄', desc: 'Throw a crystal bomb. Thieves near it freeze solid.', cd: 22, radius: 3.2, freeze: 2.8, dmg: 12 },
  song:   { name: 'Garden Song', icon: '♪', desc: 'Sing to the garden. Every seed grows a lot at once.', cd: 30, grow: 0.6, unlock: 2 },
  rush:   { name: 'Crystal Rush', icon: '⚡', desc: 'Every crystal tower shoots twice as fast for 6 seconds.', cd: 40, dur: 6, unlock: 4 },
};
export const PETRA_FLY_SPEED = 7.5;  // she flies out to collect dropped shards
export const PETRA_HOME = [2.8, -12.2];
export const EMBOLDEN_PER_SHARD = 0.07; // +7% thief HP per shard that escaped

// Path from the city's edge to Petra's vault (x, z).
export const PATH = [
  [-8, 19], [-8, 8], [6, 8], [6, -2], [-6, -2], [-6, -9], [0, -9], [0, -12.4],
];
export const VAULT_POS = [0, -14];

export const PADS = [
  [-10.2, 14], [-5.8, 12.5], [-5.8, 5.8], [-1, 10.2], [3.5, 5.8],
  [8.2, 3], [3.8, 0.2], [0, -4.2], [-3.8, 0.2], [-8.2, -5.5],
  [-3.8, -6.8], [2.2, -11], [-2.2, -11.6], [3, -6.8],
];

export const PLOTS = [[6.2, -11.2], [9, -11.2], [6.2, -14.4], [9, -14.4]];

export const SEEDS = {
  amethyst: {
    name: 'Amethyst Spire', short: 'Amethyst', color: '#b38cff', glow: '#d9c2ff',
    cost: 20, grow: 7, desc: 'Fires crystal darts at a single thief.',
    range: 4.4, rate: 0.55, dmg: 10,
  },
  rose: {
    name: 'Rose Quartz Bloom', short: 'Rose', color: '#ff8fc0', glow: '#ffd0e6',
    cost: 30, grow: 10, desc: 'Sticky pink aura. Slows every thief nearby.',
    range: 3.3, rate: 0.25, dmg: 2.2, slow: 0.45,
  },
  geode: {
    name: 'Aqua Geode', short: 'Geode', color: '#5fe3d0', glow: '#c4fff6',
    cost: 45, grow: 13, desc: 'Lobs geodes that shatter on groups.',
    range: 5.4, rate: 1.6, dmg: 24, splash: 1.9,
  },
  citrine: {
    name: 'Citrine Prism', short: 'Citrine', color: '#ffc94a', glow: '#fff0b8',
    cost: 70, grow: 16, desc: 'Sunbeam that chains between 3 thieves.',
    range: 4.8, rate: 0.9, dmg: 15, chain: 3, unlock: 4,
  },
};
export const LEVEL_MULT = [1, 1.65, 2.5];
export const LEVEL_RANGE = [0, 0.5, 1.0];
export const UPGRADE_COST = (seed, lvl) => Math.round(SEEDS[seed].cost * (0.9 + lvl * 0.5));

export const THIEVES = {
  sneak:   { name: 'Sneak',        hp: 32,  speed: 2.9, carry: 1, reward: 4,  scale: 1.15 },
  dasher:  { name: 'Dasher',       hp: 22,  speed: 4.6, carry: 1, reward: 5,  scale: 1.0 },
  bruiser: { name: 'Bruiser',      hp: 115, speed: 1.7, carry: 2, reward: 8,  scale: 1.6, splits: ['cub', 2] },
  cub:     { name: 'Bruiser Jr.',  hp: 30,  speed: 2.5, carry: 1, reward: 3,  scale: 0.95, model: 'bruiser' },
  stack:   { name: 'Trenchcoat Trio', hp: 80, speed: 1.9, carry: 3, reward: 6, scale: 1.2, splits: ['sneak', 3] },
  boss:    { name: 'Big Bandit',   hp: 950, speed: 1.15, carry: 5, reward: 70, scale: 2.6 },
};

// Each wave: list of [type, count, spacingSeconds, startDelay]
export const WAVES = [
  { groups: [['sneak', 5, 1.6, 0]], hint: 'A few sneaky raccoons. Easy does it.' },
  { groups: [['sneak', 8, 1.1, 0]] },
  { groups: [['sneak', 6, 1.0, 0], ['dasher', 4, 0.8, 6]], hint: 'Dashers! Tiny, fast, rude.' },
  { groups: [['bruiser', 3, 3.0, 0], ['sneak', 6, 0.9, 2]], hint: 'Bruisers carry two shards each.' },
  { groups: [['boss', 1, 0, 0], ['sneak', 4, 1.2, 4]], hint: 'The Big Bandit himself. Watch that sack…' },
  { groups: [['dasher', 10, 0.55, 0], ['sneak', 6, 0.8, 4], ['stack', 2, 3, 8]], hint: 'Is that… three raccoons in a coat?' },
  { groups: [['bruiser', 6, 1.8, 0], ['dasher', 6, 0.7, 5]] },
  { groups: [['sneak', 14, 0.45, 0], ['stack', 3, 2.5, 4]], hint: 'The whole gang is coming.' },
  { groups: [['bruiser', 8, 1.3, 0], ['dasher', 10, 0.5, 3]] },
  { groups: [['boss', 2, 9, 0], ['bruiser', 4, 2.0, 5]], hint: 'Two Big Bandits. They brought friends.' },
  { groups: [['dasher', 16, 0.35, 0], ['bruiser', 8, 1.2, 4], ['sneak', 12, 0.5, 8]] },
  { groups: [['boss', 3, 6, 0], ['bruiser', 10, 1.0, 2], ['dasher', 14, 0.4, 6]], hint: 'Final heist. Hold the vault!' },
];
export const WAVE_HP_GROWTH = 0.17;
