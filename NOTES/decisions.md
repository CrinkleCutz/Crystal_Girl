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

### [DEC-004] Textures: procedural canvas first, generated PNGs override via manifest
**Date**: 2026-12-03
**Status**: Accepted

**Context**:
- User wants gpt-image-2 textures, but no OpenAI API key is configured on this machine yet, and cost/free-tier eligibility is unverified.

**Options Considered**:
1. **Block on the key** — Cons: no previewable game in the meantime.
2. **Procedural canvas textures now; `assets/textures/manifest.json` lists any generated PNG that should replace one by name** — Pros: game always works offline/without assets; swapping is zero-code.

**Decision**:
- Option 2. `js/textures.js` paints every texture in code; if its name is in the manifest it hot-swaps to `assets/textures/<name>.png`. Manifest is `[]` until generation runs.

**Consequences**:
- No 404s for missing PNGs (we only request what the manifest lists).
- `tools/gen_textures.mjs` (to write) will fill `assets/textures/` and the manifest when `OPENAI_API_KEY` is set.

### [DEC-005] Core loop & controls
**Date**: 2026-12-03
**Status**: Accepted

**Decision**:
- Tap-only control scheme (works identically for mouse): tap plot → seed sheet; tap sprout → "hum" (+growth); tap ripe crystal → satchel (4 slots); tap satchel slot then a pad → tower. Tap tower → Grow (upgrade, ★1–3) or Uproot & move (back to satchel at its level — towers are living and mobile, which is the "grow" twist on TD).
- Petra's active power **Crystal Burst** (tap button, tap road): freezes thieves in crystal for 2.8 s, 22 s cooldown. *(Superseded by DEC-010: now the Freeze Bomb in Petra's powers menu.)*
- Thieves: Sneak / Dasher / Bruiser (carries 2) / Big Bandit boss (carries 5; sack bursts into 5 sneaks at half HP — the surprise).
- Shards: thief grabs at vault, runs back; killed carrier drops shard which rolls home; inbound thieves can snatch loose shards. Escaped shards raise "Gang +X%" (HP +7 %/shard, speed +2.45 %/shard) and give the gang red eyes.
- Camera auto-fits the board to the screen; landscape rotates the board 90° so its long axis runs across the screen.
- Keyboard extras on desktop: Space = send wave, B = burst, 1–4 = satchel, P/Esc = pause.

**Related**: DEC-002

### [DEC-006] Balance target, validated by a headless bot
**Date**: 2026-12-03
**Status**: Accepted

**Context**:
- Needed evidence the 12 waves are winnable but not trivial, without hand-playing 12 minutes per tweak.

**Decision**:
- A Playwright script (kept outside the repo, in the session scratchpad) drives the real `Game` with three bots. Results after `WAVE_HP_GROWTH` 0.13 → 0.17:
  - *good* (fills pads, upgrades, uses Burst on fleeing carriers): wins 20/20, but boss waves 10/12 pull 5 shards out of the vault before they're recovered.
  - *lazy* (6 towers, never upgrades): loses at wave 12.
  - *none* (1 tower): loses at wave 7.
- That's the intended curve: upgrading/Burst matters from wave ~9.

### [DEC-007] Delight layer: nightfall, prismatic crystals, banter
**Date**: 2026-12-03
**Status**: Accepted

**Decision**:
- Sky/sun/fog/exposure lerp from golden hour to moonlit night as waves progress; crystals and lamps carry the light late game.
- 14 % of harvests from wave 2 on are *Prismatic* (rainbow, +50 % damage, persists through uproot).
- Petra quips when a shard is grabbed; raccoons taunt when one escapes; thieves hop in alarm on the grab; trash-can lid pops when a thief climbs out.

### [DEC-008] Texture generator script: cheapest defaults, stops on auth/billing errors
**Date**: 2026-12-03
**Status**: Accepted

**Context**:
- User wants gpt-image-2 textures but is unsure about cost and free-tier eligibility.

**Decision**:
- `tools/gen_textures.mjs`: 6 textures max, `quality=low`, 1024², JPEG at compression 82 (keeps phone downloads small), one image per texture, `--dry-run` shows the plan without calling the API. Stops at the first 401/403/429 instead of retrying.
- Manifest format moved to `{ name: file }` (array form still accepted) so JPEGs work.
- Key only via `OPENAI_API_KEY` env var; never written to disk by the script.

**Assumed (unverified this session)**:
- gpt-image-2 accepts the same `/v1/images/generations` parameters as gpt-image-1 (`size`, `quality`, `output_format`, `output_compression`) and returns `data[0].b64_json`. If the first real run fails, check the docs link in the user's brief.

**Verified**:
- Override path: a temporary `grass.jpg` + manifest entry replaced the grass in the rendered scene; reverted afterwards.

### [DEC-009] "Update available" button instead of forced reloads
**Date**: 2026-12-04
**Status**: Accepted

**Context**:
- Pushing never disturbs a running game: every file loads at startup and nothing is fetched mid-game (checked: the only fetches are the texture manifest and textures, both at load).
- But GitHub Pages sends `Cache-Control: max-age=600`, so a plain reload within ~10 minutes of a push can serve the old build, or a mix of old and new modules.

**Options Considered**:
1. **Do nothing**: players hard-refresh when something looks off. Free, but a mixed-version reload can black-screen.
2. **Auto-reload on new version**: always fresh, but kills a run mid-wave.
3. **Offer it**: detect a newer build and show a button; the player picks the moment.

**Decision**:
- Option 3. `js/version.js` (baked into the code the player loaded) vs `version.json` (what the server has), both written by `tools/stamp-version.sh` from the versioned pre-commit hook in `.githooks/` whenever a commit touches index.html, css/, js/ or assets/.
- `js/update.js` polls `version.json?t=<now>` (query string skips the CDN cache) every 90 s and when the tab comes back.
- Shown on the title, pause and end screens; mid-run only a toast plus a gold dot on the pause button. Never interrupts a wave.
- "Update" first re-fetches every listed file with `cache: 'reload'` so the reload can't mix stale cached modules, then reloads with `?v=<build>`.
- Only a *newer* timestamp triggers it, so a stale copy of version.json can't nag.

**Consequences**:
- Each clone must run `git config core.hooksPath .githooks` once, or commits won't stamp a version (the game still works; it just won't announce the update).
- The hook chains to `.git/hooks/pre-commit` so the global large-file guard still runs.
- Commits that only touch NOTES/docs/tools don't announce an update.

### [DEC-010] Crystal Girl becomes the active hero; splitting thieves; live menus
**Date**: 2026-12-04
**Status**: Accepted
**Supersedes**: the Burst button part of DEC-005

**Context**:
- Playtest notes from the owner: Petra just idles in the garden; the Burst button wasn't discoverable ("good idea, poorly implemented"); open menus went stale (Grow stayed greyed out after earning enough); tapping outside a menu didn't close it; wanted thieves that burst into smaller ones.

**Decision**:
- **Tap Petra** to open *Crystal Girl's powers*: Freeze Bomb (from start, she throws it from wherever she is), Garden Song (wave 2: every seed +60% grown), Crystal Rush (wave 4: towers fire 2× for 6 s). A pulsing gold star over her head means a power is ready; a one-time tip appears in wave 1. Burst button removed; `B` still throws the Freeze Bomb.
- Tap target for Petra is screen-space (~40 px), so she's tappable mid-flight; a direct hit on a plot/pad wins over her wide zone.
- **Shard fetching**: dropped shards no longer roll home. They wait on the road; Petra flies (7.5 u/s, aura + sparkle trail) to the nearest one, carries them above her head and flies them to the vault. Thieves can still snatch a waiting shard first, so her trip is a race.
- **Splitting thieves** (`splits: [type, n]` in config): Bruiser → 2 Bruiser Jr.; new **Trenchcoat Trio** (three raccoons in a coat) → 3 Sneaks. Children walk toward the vault.
- **Live menus**: each sheet has a state key (affordability, locks, cooldown seconds); `ui.tick()` re-renders when it changes.
- **Tap outside closes**: an open sheet swallows the next canvas tap and closes; tapping the dim area around Pause/How to play closes those.

**Consequences**:
- Lose check and wave-end check now include shards Petra is carrying.
- Good-bot sim got easier (20/20 kept in 4 runs; lazy still loses at 11–12, single-tower at 7). Level-based retuning comes with the level system.

### [DEC-011] Crystal combos and heist intel
**Date**: 2026-12-04
**Status**: Accepted

**Context**:
- Owner picked two ideas (from genre knowledge; the Reddit thread could not be fetched): tower synergies and a pre-wave lineup.

**Decision**:
- **Combos**: two placed crystals within `COMBO_RANGE` (6.2) whose seed pair is in `COMBOS` link up (glowing line, "Combo!" floater, one-time explanatory toast). 7 combos: Sticky Shards (rose+geode: geode blasts slow), Sunlit Darts (amethyst+citrine: +35% dart dmg, +1 beam jump), Twin Spires (2 amethyst: +25% rate), Warm Glow (rose+citrine: aura ×2.5 dmg, +0.6 range), Geode Flare (geode+citrine: splash ×1.4), Thorny Bloom (rose+amethyst: darts +40% vs slowed), Rockslide (2 geode: +25% rate). One instance per combo per tower (no stacking).
- Discoverability: while a satchel crystal is selected, pads where it would form a combo pulse gold and larger; the tower menu lists active combos and "combo idea" partners.
- **Heist intel**: between waves a "Next heist" strip above the satchel shows raccoon chips (count, trait icons, NEW tag for types not seen this run). Tap it for mugshot cards (name, what it does, traits).

**Consequences**:
- Pad layouts need pairs within 6.2 of each other or combos are impossible: a rule for the level generator.

### [DEC-012] Four seasons, procedurally generated maps with fairness rules, day/night cycle
**Date**: 2026-12-04
**Status**: Accepted

**Context**:
- Owner asked for levels of 11 regular + 1 boss wave, each in a theme (spring village, summer city, autumn forest town, winter mountain village), a day/night cycle per level (morning before wave 1 → middle of the night at the boss), procedural layouts, one-time pad repositioning before wave 1, and asked whether procedural generation is a good idea for tower defense.
- The request said "five levels" but listed four themes and marked Level 4 "hardest". Built four; a fifth is one entry in `js/levels.js` (+ a theme).

**Assessment: is procedural generation right for TD?**
- Classic TD mostly uses hand-made maps because mastery comes from learning a map; roguelike TDs generate them for replay value. The real risk is the one the owner named: an unfair or unwinnable layout.
- Approach: generate, but only accept maps that pass written rules (R1–R11 in `js/levelgen.js`), fall back to the hand-made map if 40 attempts fail, and make every map replayable by seed ("Restart this map" / "Try a new map", map number shown in Pause). Strategy that carries across maps lives in the crystals, combos and powers, not the road shape.
- Evidence: 800 seeds (200 per level) → 0 fallbacks, avg 4 attempts, ~20 ms/map; every accepted map re-validates; same seed → identical map. Balance bot on generated maps: strong bot wins all four seasons (2 maps each, 3 in winter) keeping 20/20; weak bot (≤6 towers, no upgrades/powers) wins spring (14 kept) and summer (10–11), loses autumn (0–1) and winter (dies at wave 9–10).

**Decision**:
- `js/levels.js`: 4 levels (road length band, pad count 14/13/13/12, start glimmer, HP multiplier 1.0/1.25/1.6/2.1, favourite thief) and `makeWaves()` — one shared 11-wave script scaled per level + a per-level boss wave (bosses only in wave 12 now).
- `js/levelgen.js`: road = gate on the bottom edge → 1–3 serpentine runs → garden arch → vault; pads chosen from rule-passing candidates (vault defence first, then early defence, then spread). Leftover candidates become "move spots".
- Rules: R1 length band · R2 road never within 5.2 of itself · R3 on board, clear of garden plots/tower · R4 pads 2.35–3.3 from the road centre · R5 every pad covers ≥ 6 units of road · R6 no overlaps, inside the tappable area · R7 ≥ 2 pads on the first third · R8 ≥ 3 pads on the last quarter · R9 ≥ 75% of the road covered · R10 every pad has a combo partner · R11 ≥ 6 move spots, each obeying R4–R6.
- `js/themes.js` + new models/textures: spring (meadow, cottages, blossom trees, sheep, petals), summer (asphalt roads, modern blocks with rooftop pools, palms, fountain, umbrellas, beach + sea backdrop), autumn (leafy ground, timber cottages, autumn trees, jack-o'-lanterns that light at night, hay, scarecrow, falling leaves), winter (snow, chalets with snowy roofs, snowy pines, snowmen, candy canes, skis, frozen pond, Christmas tree with lights, mountain backdrop, snowfall).
- `js/sky.js`: hour = 7 + 17 × progress (progress = waves started / 12, eased). Sun arcs 6:00–19:30, moon from 19:00; one shadow-casting light crossfades sun → moon; sky gradient, fog, exposure from keyframes; lamps/lanterns/fairy lights ramp up after ~18:00. HUD sky dial (top right) shows the sun or moon travelling across a small sky with a word (Morning … Night).
- Pad moves: before wave 1, tap an empty pad (or Move in a tower's menu) → glowing spots appear → tap one. Each pad once; the old place becomes a spot. Wave 1 ends the window.
- Seasons screen after Play; winning unlocks the next (localStorage `cg_progress`, best stars per season). `?unlock=all` opens every season for previewing.

**Consequences**:
- `C.WAVES`/`C.PATH`/`C.PADS` are no longer the source of truth (kept as the fallback map). Restarting rebuilds the world from the seed (pad moves reset).
- Strong-bot results mean a perfect player never loses a shard even in winter; difficulty is tuned for real players (weak bot curve), revisit after real playtests.

### [DEC-013] Kid-friendly "How to play" pages with strategy tips
**Date**: 2026-12-04
**Status**: Accepted

**Context**:
- Owner: instructions should let a user, especially a kid, understand what to do and how to build strategies.

**Decision**:
- `js/howto.js`: 8 short pages (story → grow → guard → make it stronger → combos → Crystal Girl's powers → meet the gang → tips to win), one big emoji each, 2–3 short sentences, bold key words, page dots, Back / Next, "Got it!" on the last page.
- Crystal, combo, power and raccoon lists are generated from `config.js`, so the instructions can't drift from the game.
- Tips page teaches strategy: fill all plots early, use road bends, Rose before strong crystals, Geodes for crowds, read Next heist, keep defence near the vault, save Freeze Bomb for shard carriers, move pads before wave 1, call waves early for bonus.
- Reachable from the title and from Pause. Only the page text scrolls, so Next/Back stay on screen on small phones (checked on iPhone SE size: Next visible on all 8 pages).

**Consequences**:
- New game features need a line in `howto.js` (or come for free if they're in config lists).

### [DEC-014] Night uses practical light; Crystal Girl keeps the garden clear
**Date**: 2026-12-04
**Status**: Accepted

**Context**:
- Owner: nights too dark to see raccoons. Light the scene with street lamps and porch lights instead of brightening the whole night.
- Owner: players tapped Crystal Girl when they meant to tap the garden.

**Decision**:
- Lamps every ~6 units along the whole road, alternating sides, placed before buildings so nothing crowds them. Each casts an additive warm pool of light (radius 3.6) centred toward the road. Houses near the road get a porch lantern and a pool on the side facing the road.
- Raccoons inside a pool get lit. Each raccoon has its own copy of its fur materials, with emissive = its own colour × lamplight, so dark masks stay dark and the face stays readable. The global night level is unchanged, so night still looks like night.
- Petra: a direct tap on a plot always beats her tap zone. After tending she waits ~1.4 s, then walks to a rest spot chosen on screen. Her whole body must cover no plot, not the vault, and not the HUD; she must not stand behind scenery and must stay near the garden. The spot is recomputed when the camera changes (portrait and landscape view the garden from different sides).

**Consequences**:
- Night pools are transparent quads: cheap, no extra real lights or shader cost.
- Probe `petra.mjs`: 20/20 plot taps reach the plot on phone and desktop after she rests.

### [DEC-015] Difficulty levels: Easy (the original balance) → Normal → Hard → Heist Master
**Date**: 2026-12-04
**Status**: Accepted

**Context**:
- Owner: too easy to get through every season. Add a difficulty choice on the title screen; the current game is "Easy".

**Options Considered**:
1. Flat multipliers from wave 1: the first test collapsed even the strong bot by wave 2–4 on Hard. A wall, not a challenge.
2. **Ramp**: extra toughness grows over the day (30% of the bonus in wave 1 → 100% at midnight), plus more thieves, slightly faster, a little less glimmer, and the gang toughens more per escaped shard. Chosen.

**Decision** (`C.DIFFICULTY`):
- Normal: hp ×1.7, count ×1.12, speed ×1.05, glimmer ×0.95, embolden ×1.2
- Hard: hp ×2.4, count ×1.22, speed ×1.08, glimmer ×0.9, embolden ×1.4
- Heist Master: hp ×3.0, count ×1.28, speed ×1.1, glimmer ×0.88, embolden ×1.6
- The choice is remembered (`cg_progress.difficulty`). Stars are kept per difficulty (Easy keeps the old key, so existing stars survive); winning on any difficulty unlocks the next season. Pause shows the difficulty.

**Evidence** (scratchpad `sim.mjs`, strong bot = fills plots, upgrades, uses powers; weak bot = ≤6 towers, no upgrades or powers):
- Easy: strong bot 8/8 wins with 20/20; weak bot wins spring and summer only.
- Normal: strong bot 8/8 with 20/20; weak bot loses every season (by wave 6–10).
- Hard: strong bot 7/8 (autumn once kept 15; winter lost once at wave 9).
- Heist Master: strong bot wins spring and summer 6/6 with 20/20, autumn 3/3 keeping 15, winter 1/3.

**Consequences**:
- The bots aren't people. Tune with real playtests, especially Normal and Heist Master winter.

### [DEC-016] Living board: seasonal wildlife and villagers who hide from waves
**Date**: 2026-12-04
**Status**: Accepted

**Context**:
- Owner: add seasonal wild animals exploring the map, and villagers who come out of their homes between waves and run back inside, panicking, when a wave starts.

**Decision** (`js/critters.js`, decorative only: never tappable, no effect on play):
- Animals per season: spring bunnies + ducks · summer gulls (take off when startled) + sideways crabs · autumn squirrels + deer · winter arctic foxes + snow hares. Each wanders between walkable spots and bolts away from any raccoon within 3 units. All scatter when a wave starts.
- Every house gets a front door on the side facing the road. The 8 houses nearest the road (5 on phones) each have a villager, dressed for the season: sun hats, caps and shades in summer; Halloween witch hats, pumpkin heads, sheet ghosts and scarves in autumn; beanies and puffy coats in winter. Kids are smaller. They carry lanterns after dark.
- Villagers step out of their door, then wander in short legs that are checked clear of buildings (`world.clearLine`), staying near home. On `sendWave` they get a "!" bubble, throw their arms up, shout (at most 2 shouts per wave) and run home by retracing their own trail. Every leg of the trail was clear, so the way home is too. They come back out 1–5 s after a wave is cleared, and when the level is won.

**Consequences**:
- `world.walkable` is the single definition of ground walkers may use: inside the board, not in buildings/trees/props/pads/plots/vault/tower/hedge. The road is allowed.
- Probe `life.mjs` (4 seasons, desktop + phone): 0 frames of anyone standing on blocked ground (apart from a villager on their own doorstep); all villagers inside within 9 s of a wave starting; all back out after it's cleared; lanterns on at night.
