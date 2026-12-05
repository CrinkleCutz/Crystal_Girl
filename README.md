# Crystal Girl: Grow & Guard

**Play:** https://crinklecutz.github.io/Crystal_Girl/

Fifteen-year-old Petra Lampros can grow living crystal from almost nothing. As Crystal Girl she guards Crystal City — and the Bandit Raccoons want every shard she's got.

A browser 3D tower-defense game where you **grow** your towers: plant crystal seeds in the secret garden, harvest them, set them along the road, and grow them bigger. Works on phones (tap everything) and desktop.

## Seasons
Four levels, one day each (morning → midnight), 11 waves + a boss wave: 🌸 Blossom Village (spring, easiest) → ☀️ Sunny Bay City (summer) → 🍂 Pumpkin Hollow (autumn) → ❄️ Frostpeak (winter, hardest). Every map is generated from a seed and checked against fairness rules (see `js/levelgen.js`); Pause shows the map number, and you can replay the same map or try a new one. Win a season to unlock the next. Villagers and seasonal wildlife wander the map between waves (and run for it when the raccoons arrive). Pick a difficulty on the title screen: 🌱 Easy, 💎 Normal, 🔥 Hard or 🦝 Heist Master. Add `?unlock=all` to the URL to open every season.

## How to play
1. Tap a garden plot → pick a seed (costs ✦ glimmer).
2. Seeds grow by themselves; tap a sprout to hum to it and speed it up.
3. Tap a ripe crystal to harvest it into your satchel.
4. Tap it in the satchel, then tap a stone pad by the road.
5. Tap a placed crystal to **Grow** it (★★★) or **Uproot** it. Crystals next to each other can form **combos**: pads glow gold where the one you're holding would make one.
6. Before wave 1 you can **move each stone pad once**: tap an empty pad → Move → tap a glowing spot.
7. **Crystal Girl**: tap her for her powers (Freeze Bomb, Garden Song, Crystal Rush). She flies out to grab shards that thieves drop.

Thieves grab shards from the vault and run back to the city gate. Knock one out and Crystal Girl flies over to bring its shard home. Some thieves split into smaller ones when knocked out. The "Next heist" strip shows who's coming. Every shard that escapes makes the gang tougher. Survive 12 waves.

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
