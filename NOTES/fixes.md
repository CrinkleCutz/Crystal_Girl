# Fixes Log

Document solutions that worked, with reusable patterns and code examples.

---

## Template

### [FIX-XXX] Brief Description
**Date**: YYYY-MM-DD
**Related Error**: ERR-XXX
**Component**: filename or module

**Problem**:
- Brief description of what was broken

**Solution**:
- What fixed it

**Why It Works**:
- Explanation of the fix

**Reusable Pattern**:
- General rule to apply in similar situations

---

## Current Session Fixes

<!-- Add new fixes below this line -->

### [FIX-001] Sprite HP bars that stay centred on a rotating parent
**Date**: 2026-12-03
**Related Error**: —
**Component**: js/game.js (spawn / animate)

**Problem**:
- A left-anchored sprite offset by a local -0.5 x drifts sideways as the raccoon turns, because the offset rotates with the parent.

**Solution**:
- Keep both sprites at the same local point; background centred (`center.x = 0.5`), foreground scaled by fraction `f` with `center.x = 0.5 / f`.

**Why It Works**:
- Sprite left edge is at `-center.x * scale.x` in screen space = `-0.5` for both, independent of parent rotation.

**Reusable Pattern**:
- Do screen-space alignment through `Sprite.center`, never through 3D offsets under a rotating parent.

### [FIX-002] Headless growth "too slow" was the frame-time clamp, not a bug
**Date**: 2026-12-03
**Related Error**: —
**Component**: js/main.js loop (`dt = min(delta, 1/20)`)

**Problem**:
- In a 1280-wide headless SwiftShader run, a 7 s seed was only 82 % grown after 8.4 s wall time, so a harvest tap became a hum.

**Why**:
- Software rendering ran below 20 fps; the clamp makes game time slower than wall time. Intended (avoids thieves tunnelling past towers on hitches).

**Reusable Pattern**:
- In browser tests, wait on game state (`plot.t >= 1`), not wall-clock seconds.

### [FIX-003] Hidden overlays: disable pointer events on every descendant
**Date**: 2026-12-04
**Related Error**: ERR-005
**Component**: css/style.css

**Problem**:
- Invisible (opacity 0) bottom sheet intercepted taps through its buttons.

**Solution**:
- `#sheet:not(.show),#sheet:not(.show) *{pointer-events:none!important}`

**Why It Works**:
- Applies to the descendants directly, so it beats the inherited-then-overridden `auto` from `#hud button`.

**Reusable Pattern**:
- When a test tap "does nothing", check `document.elementFromPoint(x, y)` before suspecting game logic.

### [FIX-004] Road sightlines: footprint rule + camera raycast pass
**Date**: 2026-12-04
**Related Error**: ERR-006, ERR-007
**Component**: js/world.js

**Problem**:
- Scenery could hide parts of the road, including the gate where raccoons appear.

**Solution**:
- `buildBackdrop` rejects objects whose footprint radius + 2 reaches the board.
- `clearSightlines(camera)` samples the road every 0.6 units, 3 lanes × 2 heights. It raycasts from the camera (bounding-sphere prefilter) and hides any scenery hit before the road. It runs from `fitCamera`, so rotating the phone re-checks.

**Why It Works**:
- It tests the exact thing the player sees, for whatever camera the device uses.

**Reusable Pattern**:
- Check visibility constraints against the real camera, not against a 2-D approximation.
- Verified by scratchpad probe `sight.mjs`: 4 seasons × 8 maps × phone/desktop/tablet → 0 blocked road samples, 0 off-screen.
