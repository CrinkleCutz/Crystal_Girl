# Crystal Girl: Grow & Guard

**Play:** https://crinklecutz.github.io/Crystal_Girl/

Fifteen-year-old Petra Lampros can grow living crystal from almost nothing. As Crystal Girl she guards Crystal City — and the Bandit Raccoons want every shard she's got.

A browser 3D tower-defense game where you **grow** your towers: plant crystal seeds in the secret garden, harvest them, set them along the road, and grow them bigger. Works on phones (tap everything) and desktop.

## How to play
1. Tap a garden plot → pick a seed (costs ✦ glimmer).
2. Seeds grow by themselves; tap a sprout to hum to it and speed it up.
3. Tap a ripe crystal to harvest it into your satchel.
4. Tap it in the satchel, then tap a stone pad by the road.
5. Tap a placed crystal to **Grow** it (★★★) or **Uproot & move** it.
6. **Crystal Girl**: tap her for her powers (Freeze Bomb, Garden Song, Crystal Rush). She flies out to grab shards that thieves drop.

Thieves grab shards from the vault and run back to the city gate. Knock one out and its shard rolls home. Every shard that escapes makes the gang tougher. Survive 12 waves.

Desktop keys: `Space` send wave · `B` freeze bomb · `1–4` satchel · `P`/`Esc` pause.

## Run locally
```
python3 -m http.server 8765
```
then open http://127.0.0.1:8765/. No build step — three.js loads from a pinned CDN import map.

## Generated textures (optional)
All textures are painted in code. To replace them with AI-generated ones:
```
export OPENAI_API_KEY=...            # in your shell, never in a file here
node tools/gen_textures.mjs --dry-run
node tools/gen_textures.mjs --all    # one billed image per texture (6 total)
```
Results land in `assets/textures/` and are listed in `manifest.json`; the game picks them up on reload.

## Contributing
Run `git config core.hooksPath .githooks` once after cloning. The pre-commit hook stamps a build version, so anyone with the game open sees a "New version — tap to update" button after a push.

## Project notes
Design decisions, errors and fixes are logged in [`NOTES/`](NOTES/readme.md).
