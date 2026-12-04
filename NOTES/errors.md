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
