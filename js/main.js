import * as THREE from 'three';
import { loadManifest } from './textures.js';
import { Game } from './game.js';
import { initAudio, setMuted, isMuted, startMusic, stopMusic, sfx } from './audio.js';
import { watchForUpdates, applyUpdate } from './update.js';
import { Sky } from './sky.js';
import { LEVELS } from './levels.js';
import { isUnlocked, savedDifficulty, saveDifficulty } from './progress.js';
import { DIFFICULTY } from './config.js';
import { setupHowTo } from './howto.js';

const canvas = document.getElementById('c');
const $ = (id) => document.getElementById(id);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('loading').classList.remove('show');
  $('noWebgl').classList.add('show');
  throw e;
}
const lowPower = Math.min(innerWidth, innerHeight) < 500;
renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.75 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

await loadManifest();

// ---------- Scene + day/night sky ----------
const scene = new THREE.Scene();
const sky = new Sky(scene, lowPower);

const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
const game = new Game(renderer, scene, camera);
window.__game = game; // handy for debugging from the console
game.difficulty = savedDifficulty();

let mode = 'title';
// ---------- Camera fitting ----------
const PLAY = { minX: -12, maxX: 12, minZ: -18.5, maxZ: 19.5 };
const center = new THREE.Vector3(0, 0, (PLAY.minZ + PLAY.maxZ) / 2);
const camDir = new THREE.Vector3();
let camDist = 40;
function fitCamera() {
  const portrait = innerWidth < innerHeight;
  camera.fov = portrait ? 50 : 40;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const elev = THREE.MathUtils.degToRad(portrait ? 62 : 55);
  const yaw = portrait ? 0 : -Math.PI / 2; // landscape: city on the left, garden on the right
  camDir.set(Math.sin(yaw) * Math.cos(elev), Math.sin(elev), Math.cos(yaw) * Math.cos(elev));
  const topM = 64 / innerHeight * 2, botM = 86 / innerHeight * 2;
  const corners = [];
  for (const x of [PLAY.minX, PLAY.maxX]) for (const z of [PLAY.minZ, PLAY.maxZ]) for (const y of [0, 2]) corners.push(new THREE.Vector3(x, y, z));
  let lo = 10, hi = 140;
  for (let i = 0; i < 30; i++) {
    const d = (lo + hi) / 2;
    placeCam(d);
    camera.updateMatrixWorld();
    const ok = corners.every(c => {
      const p = c.clone().project(camera);
      return Math.abs(p.x) <= 1.0 && p.y <= 1 - topM && p.y >= -1 + botM;
    });
    if (ok) hi = d; else lo = d;
  }
  camDist = hi;
  placeCam(camDist);
  // R12: hide any scenery that would block the camera's view of the road
  if (mode === 'play') game.world.clearSightlines(camera);
}
function placeCam(d) {
  camera.position.copy(center).addScaledVector(camDir, d);
  camera.lookAt(center);
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  fitCamera();
}
addEventListener('resize', resize);
resize();

// ---------- Modes ----------
function show(id, on) { $(id).classList.toggle('show', on); }
const newSeed = () => 1 + Math.floor(Math.random() * 99999);
// Start (or restart) a level. Same seed = same map.
function startLevel(levelIdx, seed) {
  initAudio();
  sfx.click();
  mode = 'play';
  show('title', false); show('end', false); show('pause', false); show('levels', false);
  $('hud').classList.add('show');
  game.loadLevel(levelIdx, seed);
  game.speed = 1; $('speedBtn').textContent = '1×';
  $('pauseInfo').textContent = `${LEVELS[levelIdx].icon} ${LEVELS[levelIdx].name} · ${DIFFICULTY[game.difficulty].name} · Map #${seed}`;
  fitCamera();
  startMusic(false);
}
function toLevels() {
  initAudio();
  sfx.click();
  if (mode === 'play') { mode = 'title'; game.reset(true); game.over = true; stopMusic(); }
  show('pause', false); show('end', false); show('title', false);
  $('hud').classList.remove('show');
  game.ui.renderLevels(isUnlocked, i => startLevel(i, newSeed()));
  show('levels', true);
}
function toTitle() {
  show('levels', false);
  show('title', true);
}
function setPaused(p) {
  if (mode !== 'play' || game.over) return;
  game.paused = p;
  show('pause', p);
}

$('playBtn').onclick = toLevels;
$('levelsBack').onclick = toTitle;
$('againBtn').onclick = () => startLevel(game.levelIdx, game.seed);
$('restartBtn').onclick = () => startLevel(game.levelIdx, game.seed);
$('newMapBtn').onclick = () => startLevel(game.levelIdx, newSeed());
$('endNewMapBtn').onclick = () => startLevel(game.levelIdx, newSeed());
$('nextBtn').onclick = () => startLevel(Math.min(LEVELS.length - 1, game.levelIdx + 1), newSeed());
$('quitBtn').onclick = toLevels;
$('endQuitBtn').onclick = toLevels;
const openHow = setupHowTo(on => { show('how', on); if (on) sfx.click(); });
$('howBtn').onclick = openHow;
$('pauseHowBtn').onclick = openHow;
// Tapping the dimmed area around a pop-up closes it.
$('how').addEventListener('click', e => { if (e.target === e.currentTarget) show('how', false); });
$('pause').addEventListener('click', e => { if (e.target === e.currentTarget) setPaused(false); });
$('resumeBtn').onclick = () => setPaused(false);
$('pauseBtn').onclick = () => setPaused(true);
$('speedBtn').onclick = () => {
  game.speed = game.speed === 1 ? 2 : 1;
  $('speedBtn').textContent = game.speed + '×';
  sfx.click();
};
$('muteBtn').onclick = () => {
  initAudio();
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? '✕' : '♪';
  $('muteBtn').style.opacity = isMuted() ? 0.6 : 1;
};
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
addEventListener('keydown', e => {
  if (mode !== 'play') return;
  if (e.key === 'Escape' || e.key === 'p') setPaused(!game.paused);
  if (e.key === ' ') { e.preventDefault(); game.sendWave(); }
  if (e.key === 'b') game.useAbility('freeze');
  if (e.key >= '1' && e.key <= '4') game.selectSlot(+e.key - 1);
});

// ---------- Pointer → tap ----------
let down = null;
function aimAt(e) {
  const h = game.pick(e.clientX, e.clientY);
  if (h.ground) { game.hoverX = h.ground.x; game.hoverZ = h.ground.z; }
}
canvas.addEventListener('pointerdown', e => {
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (game.aiming) aimAt(e);
});
canvas.addEventListener('pointermove', e => {
  if (!game.aiming) return;
  const h = game.pick(e.clientX, e.clientY);
  if (h.ground) { game.hoverX = h.ground.x; game.hoverZ = h.ground.z; }
});
canvas.addEventListener('pointerup', e => {
  if (!down || mode !== 'play') return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (moved < 14 && performance.now() - down.t < 700) game.tap(e.clientX, e.clientY);
  down = null;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---------- Loop ----------
const clock = new THREE.Clock();
let titleT = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  const time = clock.elapsedTime;
  let dayP;
  if (mode === 'title') {
    titleT += dt;
    const a = titleT * 0.06;
    camera.position.set(Math.sin(a) * 30, 17, Math.cos(a) * 30 - 2);
    camera.lookAt(0, 0, -2);
    dayP = 0.55 + Math.sin(titleT * 0.05) * 0.1;   // golden afternoon behind the title
  } else {
    game.update(dt);
    game.ui.frame(dt);
    dayP = game.dayP;
  }
  const hour = sky.set(dayP, renderer);
  if (mode === 'play') game.ui.sky(hour, sky.look);
  // after sunset the lamps, lanterns and fairy lights come on
  const night = sky.night;
  game.night = night;
  for (const n of game.world.nightLights) {
    if (n.lamp) { n.lamp.userData.glow.material.opacity = 0.15 + night * 0.75; n.lamp.userData.glow.scale.setScalar(1.2 + night * 1.6); }
    else if (n.pool) n.pool.material.opacity = night * n.k;
    else n.mat.emissiveIntensity = 0.15 + night * n.on;
  }
  game.world.vaultGlow.intensity = (4 + game.vaultCount * 0.6) * (0.7 + night * 0.6);
  game.animate(dt, time);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
game.over = true; // idle board behind the title screen
loop();

$('loading').classList.remove('show');
$('title').classList.add('show');
game.ui.renderDifficulty(d => { game.difficulty = d; saveDifficulty(d); sfx.click(); });

// ---------- New version on the server? Offer it, never force it (DEC-009) ----------
watchForUpdates(() => {
  document.body.classList.add('has-update');
  if (mode === 'play' && !game.over) game.ui.toast('✨ New version ready: tap ❚❚ to update', 4);
});
document.querySelectorAll('[data-update]').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('[data-update]').forEach(x => { x.disabled = true; x.textContent = 'Updating…'; });
    applyUpdate();
  };
});
