# Crystal Girl: Grow & Guard

Browser 3D tower-defense game (three.js, no build step). Served as static files from the repo root — `index.html` loads everything else.

## Development Notes

Check `NOTES/` directory before starting any task:
- `NOTES/errors.md` - Error tracking with status (Open/Fixed)
- `NOTES/fixes.md` - Solutions and reusable patterns
- `NOTES/decisions.md` - Architecture and implementation decisions

See `NOTES/readme.md` for full workflow instructions. Every commit includes the NOTES changes it relates to.

## Run locally
`python3 -m http.server 8765` in the repo root, open http://127.0.0.1:8765/

## Rules
- Run `git config core.hooksPath .githooks` once per clone: the hook stamps the build version that drives the in-game "update available" button (DEC-009). Never hand-edit `version.json` / `js/version.js`.
- three.js is pinned (`three@0.170.0`) via the import map in `index.html`. Bump deliberately.
- Mobile first: every interaction must work by tap; test portrait phone + desktop.
- `refs/` is local-only mood art — never commit it (see DEC-003).
