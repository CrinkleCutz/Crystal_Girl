// Saved progress: which seasons are unlocked and the best stars in each.
// `?unlock=all` in the URL opens every level (handy for previewing).
import { LEVELS } from './levels.js';
import { DIFFICULTY } from './config.js';

const KEY = 'cg_progress';
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } }

const allOpen = new URLSearchParams(location.search).get('unlock') === 'all';

export function isUnlocked(i) { return allOpen || i <= (load().unlocked ?? 0); }
// Stars are kept per difficulty (Easy keeps the original key); unlocking a season counts on any difficulty.
const starKey = (i, d = 0) => d ? `${LEVELS[i].id}@${DIFFICULTY[d].id}` : LEVELS[i].id;
export function bestStars(i, d = 0) { return load().stars?.[starKey(i, d)] ?? 0; }
export function record(i, won, stars, d = 0) {
  const p = load();
  p.stars ??= {};
  if (won) {
    p.stars[starKey(i, d)] = Math.max(p.stars[starKey(i, d)] ?? 0, stars);
    p.unlocked = Math.max(p.unlocked ?? 0, Math.min(LEVELS.length - 1, i + 1));
  }
  save(p);
}

// The chosen difficulty is remembered between visits.
export function savedDifficulty() { const d = +load().difficulty; return d >= 0 && d < DIFFICULTY.length ? d : 0; }
export function saveDifficulty(d) { const p = load(); p.difficulty = d; save(p); }
