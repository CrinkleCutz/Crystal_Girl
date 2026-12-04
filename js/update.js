// "Update available" check (DEC-009).
// VERSION is baked into the code this player loaded; version.json says what the
// server has now. A running game is never touched: we only offer a reload.
import { VERSION } from './version.js';

const POLL_MS = 90_000;
let latest = null;

async function fetchLatest() {
  try {
    // The query string gets past the CDN's 10-minute cache; no-store past the browser's.
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

export function watchForUpdates(onFound) {
  const check = async () => {
    if (latest || document.hidden) return;
    const info = await fetchLatest();
    // Timestamps compare as strings; ignoring older ones means a stale CDN copy can't nag.
    if (info?.v && info.v > VERSION) { latest = info; onFound(info); }
  };
  setTimeout(check, 4000);
  setInterval(check, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}

// Refresh every file the page loads in the browser cache first, so the reload
// can't mix new files with stale cached ones; then reload with a fresh page URL.
export async function applyUpdate() {
  const files = latest?.files || [];
  await Promise.all(files.map(f => fetch(f, { cache: 'reload' }).catch(() => {})));
  const url = new URL(location.href);
  url.searchParams.set('v', latest?.v || Date.now());
  location.replace(url.toString());
}

export { VERSION };
