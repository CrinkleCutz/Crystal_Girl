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
