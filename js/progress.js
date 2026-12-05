// Saved progress: which seasons are unlocked and the best stars in each.
// `?unlock=all` in the URL opens every level (handy for previewing).
import { LEVELS } from './levels.js';

const KEY = 'cg_progress';
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } }

const allOpen = new URLSearchParams(location.search).get('unlock') === 'all';

export function isUnlocked(i) { return allOpen || i <= (load().unlocked ?? 0); }
export function bestStars(i) { return load().stars?.[LEVELS[i].id] ?? 0; }
export function record(i, won, stars) {
  const p = load();
  p.stars ??= {};
  if (won) {
    p.stars[LEVELS[i].id] = Math.max(p.stars[LEVELS[i].id] ?? 0, stars);
    p.unlocked = Math.max(p.unlocked ?? 0, Math.min(LEVELS.length - 1, i + 1));
  }
  save(p);
}
