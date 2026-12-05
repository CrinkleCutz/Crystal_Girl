#!/usr/bin/env node
// Generate painted textures with OpenAI image generation and register them in
// assets/textures/manifest.json. The game swaps them in by name; anything not
// generated keeps its procedural canvas version (see js/textures.js).
//
//   export OPENAI_API_KEY=...        (never commit it, never paste it in code)
//   node tools/gen_textures.mjs --dry-run          # show what would be generated
//   node tools/gen_textures.mjs grass cobble       # generate just these
//   node tools/gen_textures.mjs --all              # generate every texture below
//   QUALITY=medium node tools/gen_textures.mjs --all
//
// Defaults are the cheapest settings (quality "low", 1024x1024, JPEG) and one
// image per texture. Each image is a billed API call.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets/textures');
const MODEL = process.env.IMAGE_MODEL || 'gpt-image-2';
const QUALITY = process.env.QUALITY || 'low';

const STYLE = 'Hand-painted stylized game texture, cozy pixel-art-inspired storybook palette of warm sandstone, lavender, sage green and soft teal, ' +
  'golden-hour light, flat top-down orthographic view, seamless tileable, no text, no logos, no characters, no borders.';

const PROMPTS = {
  grass: 'Short meadow grass with tiny lavender and buttercup specks.',
  cobble: 'Rounded cobblestones in warm sandstone and dusty rose tones with soft mossy gaps.',
  brick: 'Old castle stone blocks in warm peach sandstone, a few ivy leaves at the edges.',
  roof: 'Overlapping rounded slate roof shingles in pale grey-lilac (will be tinted in game).',
  facade: 'Cream plaster townhouse wall with two rows of two warmly lit square windows with wooden frames and terracotta sills.',
  soil: 'Dark rich garden soil in tilled furrows with tiny pebbles.',
  snow: 'Fresh soft snow with gentle blue shadows and sparkles.',
  leafy: 'Autumn meadow grass covered in fallen orange, red and golden leaves.',
  asphalt: 'Clean dark grey asphalt road with a dashed cream centre line running vertically.',
  glass: 'Modern building facade: grid of four by four glass windows, some warmly lit, pale frames.',
  wood: 'Horizontal wooden chalet planks in warm brown with four small warmly lit square windows.',
};

const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const names = args.includes('--all') || dry ? Object.keys(PROMPTS) : args.filter(a => !a.startsWith('--'));
if (!names.length) { console.log('Nothing to do. Pass texture names, --all, or --dry-run.'); process.exit(0); }
const unknown = names.filter(n => !PROMPTS[n]);
if (unknown.length) { console.error('Unknown texture(s):', unknown.join(', '), '\nKnown:', Object.keys(PROMPTS).join(', ')); process.exit(1); }

if (dry) {
  console.log(`Would generate ${names.length} image(s) with ${MODEL}, quality=${QUALITY}, 1024x1024:`);
  names.forEach(n => console.log(` - ${n}: ${PROMPTS[n]}`));
  process.exit(0);
}

const key = process.env.OPENAI_API_KEY;
if (!key) { console.error('OPENAI_API_KEY is not set. Export it in your shell first (do not put it in a file in this repo).'); process.exit(1); }

await mkdir(OUT, { recursive: true });
let manifest = {};
try {
  const raw = JSON.parse(await readFile(join(OUT, 'manifest.json'), 'utf8'));
  manifest = Array.isArray(raw) ? Object.fromEntries(raw.map(n => [n, `${n}.png`])) : raw;
} catch { /* first run */ }

for (const name of names) {
  process.stdout.write(`Generating ${name}… `);
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL, prompt: `${PROMPTS[name]} ${STYLE}`, size: '1024x1024', quality: QUALITY, n: 1,
      output_format: 'jpeg', output_compression: 82,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.log('failed.');
    console.error(`  HTTP ${res.status}: ${body?.error?.message || JSON.stringify(body).slice(0, 300)}`);
    if (res.status === 401 || res.status === 403 || res.status === 429) break; // auth / billing / quota: stop spending attempts
    continue;
  }
  const b64 = body?.data?.[0]?.b64_json;
  if (!b64) { console.log('no image in response.'); continue; }
  const file = `${name}.jpg`;
  await writeFile(join(OUT, file), Buffer.from(b64, 'base64'));
  manifest[name] = file;
  await writeFile(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`saved assets/textures/${file}${body.usage ? ` (tokens: ${JSON.stringify(body.usage)})` : ''}`);
}
console.log('Done. Reload the game to see generated textures.');
