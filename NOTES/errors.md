# Errors Log

Track errors encountered during development, their root causes, and fixes applied.

---

## Template

### [ERR-XXX] Brief Description
**Date**: YYYY-MM-DD
**Component**: filename or module
**Severity**: Critical | High | Medium | Low
**Status**: Fixed | Open | Workaround

**Symptoms**:
- What was observed

**Root Cause**:
- Why it happened

**Fix Applied**:
- What was changed

**Lesson Learned**:
- Pattern to follow or avoid in future

**Related**: ERR-XXX, DEC-XXX

---

## Current Session Errors

<!-- Add new errors below this line -->

### [ERR-001] Console 404 for assets/textures/manifest.json
**Date**: 2026-12-03
**Component**: js/textures.js
**Severity**: Low
**Status**: Fixed

**Symptoms**:
- Headless run logged `Failed to load resource: 404` on every load.

**Root Cause**:
- `loadManifest()` fetches the manifest, which didn't exist yet.

**Fix Applied**:
- Committed `assets/textures/manifest.json` containing `[]`.

**Lesson Learned**:
- Any optional asset index must ship as an empty file, not be absent.

**Related**: DEC-004

### [ERR-002] Win declared while dropped shards were still rolling home
**Date**: 2026-12-03
**Component**: js/game.js (update → wave end)
**Severity**: Medium
**Status**: Fixed

**Symptoms**:
- Balance sim ended a won game with vault 15, lost 0 — five shards unaccounted for.

**Root Cause**:
- Wave-end check only required no thieves + empty spawn queue; loose shards were mid-roll.

**Fix Applied**:
- Wave end also requires `this.loose.length === 0`.

**Lesson Learned**:
- Conservation check (vault + loose + carried + lost == TOTAL) is a cheap invariant to assert in sims.

### [ERR-003] Phone top bar wrapped at two-digit wave numbers
**Date**: 2026-12-03
**Component**: css/style.css (.topbar)
**Severity**: Low
**Status**: Fixed

**Symptoms**:
- iPhone 13 portrait at wave 11: pause button dropped to a second row over the board.

**Fix Applied**:
- `flex-wrap:nowrap`; under 420 px hide the "Wave" label (`.wlabel`) and tighten gaps.

### [ERR-004] Restart mid-wave left in-flight projectiles in the scene
**Date**: 2026-12-03
**Component**: js/game.js (reset)
**Severity**: Low
**Status**: Fixed

**Symptoms**:
- Found by code review during an edge-case pass: `reset()` emptied `this.shots` without removing their meshes.

**Fix Applied**:
- `reset()` removes each shot mesh first. Verified: after restart during wave 1, scene child count returns to the 7 base objects (3 lights, world, Petra, 2 rings).

### [ERR-005] Closed menu still caught taps on phones
**Date**: 2026-12-04
**Component**: css/style.css (#sheet)
**Severity**: High
**Status**: Fixed

**Symptoms**:
- Headless phone test: after closing a menu, taps in the lower-middle of the screen did nothing (couldn't open a tower, couldn't throw the Freeze Bomb). `elementFromPoint` returned an invisible `.seed` / `.power` button.

**Root Cause**:
- `#sheet` hides with `opacity:0; pointer-events:none`, but the rule `#hud button { pointer-events:auto }` re-enables every button inside it, so the invisible buttons kept receiving taps (and could even plant a seed by accident).

**Fix Applied**:
- `#sheet:not(.show), #sheet:not(.show) * { pointer-events:none !important }`.

**Lesson Learned**:
- `pointer-events:none` on a parent is inherited, not enforced: any descendant rule that sets `auto` punches through. Hide interactive overlays from the descendants down.

**Related**: FIX-003, DEC-010

### [ERR-006] Winter mountains leaned over the start of the road
**Date**: 2026-12-04
**Component**: js/world.js (buildBackdrop)
**Severity**: Medium
**Status**: Fixed

**Symptoms**:
- Owner saw part of a mountain on top of the road at the city gate in a winter level, so raccoons vanished from view.

**Root Cause**:
- Backdrop placement only kept each object's *centre* off the board. Mountains have a base radius of up to 30, so a mountain centred just off the board still spread over it.

**Fix Applied**:
- Backdrop objects keep their whole footprint ≥ 2 units off the board; plus the sightline pass (R12) hides anything between the camera and the road.

**Lesson Learned**:
- Placement rules must use an object's footprint, never just its centre.

**Related**: FIX-004, DEC-014

### [ERR-007] Raycasts against a just-built world used stale positions
**Date**: 2026-12-04
**Component**: js/world.js clearSightlines, js/game.js restSpot
**Severity**: Medium
**Status**: Fixed

**Symptoms**:
- The road-visibility probe reported Petra's tower blocking the road in the middle of the city, nowhere near the tower.

**Root Cause**:
- three.js only refreshes `matrixWorld` when a frame renders. Raycasting straight after `loadLevel` saw every child at its parent's origin. The in-game sightline pass runs at exactly that moment.

**Fix Applied**:
- `root.updateMatrixWorld(true)` before any raycast against a fresh world.

**Lesson Learned**:
- Before raycasting objects added this frame, update their matrices.

**Related**: FIX-004
