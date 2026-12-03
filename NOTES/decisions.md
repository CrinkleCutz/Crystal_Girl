# Decisions Log

Track architectural and implementation decisions with context and rationale.

---

## Template

### [DEC-XXX] Decision Title
**Date**: YYYY-MM-DD
**Status**: Accepted | Superseded | Deprecated
**Supersedes**: DEC-XXX (if applicable)

**Context**:
- What problem or need prompted this decision

**Options Considered**:
1. **Option A**: Description
   - Pros: ...
   - Cons: ...
2. **Option B**: Description
   - Pros: ...
   - Cons: ...

**Decision**:
- What was chosen and why

**Consequences**:
- What this decision enables or constrains

**Related**: DEC-XXX, ERR-XXX

---

## Current Session Decisions

<!-- Add new decisions below this line -->

### [DEC-001] Static three.js, no build step, CDN import map
**Date**: 2026-12-03
**Status**: Accepted

**Context**:
- Repo is served as static files; game must load from a single `index.html` and work on phones.

**Options Considered**:
1. **Vite/bundler build** — Pros: tree-shaking, npm deps. Cons: needs a build/deploy step the static host doesn't run; committed `dist/` drifts.
2. **Native ES modules + import map to jsDelivr (three@0.170.0, pinned)** — Pros: zero build, edit-and-push previews. Cons: depends on CDN availability; first load fetches three.js (~600 KB).

**Decision**:
- Option 2. Version pinned so the CDN can't change behaviour under us.

**Consequences**:
- All game code lives in `js/*.js` as ES modules. No npm in the shipped game. Tooling (`tools/`) may use node but is never loaded by the page.

### [DEC-002] Game concept: tower defense where towers are grown
**Date**: 2026-12-03
**Status**: Accepted

**Context**:
- Brief (user, 2026-12-03): "Crystal Girl: Grow & Guard" — Petra Lampros, 15, grows living crystal; villains of Crystal City try to steal her shards. Plant seeds in a secret garden → raise into defenders → place across the city. Lost crystals make villains stronger. Earlier brief also asked for "raccoon heist vibes", fun, a little surprising.

**Decision**:
- One diorama map: Petra's secret garden (vault + seed plots, styled after `refs/` — ruined tower, lavender, warm stone, glowing crystals) next to Crystal City streets. Thieves walk the street path to the vault, grab shards and run back out. Shards carried by a defeated thief drop and roll home.
- Thieves are the **Bandit Raccoons** gang (raccoon-masked henchmen + actual raccoons) — keeps the heist flavour inside the tower-defense brief.
- Stolen shards that escape = "Emboldened": later waves get tougher.

**Consequences**:
- Core loop needs: path + build pads, garden plots with timed growth, tower upgrades ("grow" in place), wave director, shard carry/drop/return logic.

### [DEC-003] Reference art stays out of the public repo
**Date**: 2026-12-03
**Status**: Accepted

**Context**:
- `refs/` holds 3 mood images (~5 MB). Repo `CrinkleCutz/Crystal_Girl` is PUBLIC.

**Decision**:
- `refs/` is gitignored; the game uses only assets generated in code (or by the texture tool). Provenance of refs is unknown, so we don't redistribute them.
