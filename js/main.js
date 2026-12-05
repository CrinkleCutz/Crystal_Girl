import * as THREE from 'three';
import { loadManifest } from './textures.js';
import { Game } from './game.js';
import { initAudio, setMuted, isMuted, startMusic, stopMusic, sfx } from './audio.js';
import { watchForUpdates, applyUpdate } from './update.js';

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

// ---------- Scene: Crystal City at golden hour ----------
const scene = new THREE.Scene();
const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256;
{
  const g = sky.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#2b2d5c'); gr.addColorStop(0.45, '#7b6bb0'); gr.addColorStop(0.75, '#f0a98a'); gr.addColorStop(1, '#ffd9a0');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
}
const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTex;
scene.fog = new THREE.Fog('#9a86b8', 50, 130);

const hemi = new THREE.HemisphereLight('#cfe6ff', '#4a3550', 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffc89a', 2.4);
sun.position.set(-14, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 24, bottom: -24, near: 1, far: 70 });
sun.shadow.bias = -0.0008;
scene.add(sun);
const fill = new THREE.DirectionalLight('#9ab8ff', 0.5);
fill.position.set(12, 8, -10);
scene.add(fill);

const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
const game = new Game(renderer, scene, camera);
window.__game = game; // handy for debugging from the console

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
let mode = 'title';
function show(id, on) { $(id).classList.toggle('show', on); }
function startGame() {
  initAudio();
  sfx.click();
  mode = 'play';
  show('title', false); show('end', false); show('pause', false);
  $('hud').classList.add('show');
  game.reset();
  fitCamera();
  startMusic(false);
}
function toTitle() {
  mode = 'title';
  game.reset();
  game.over = true;
  show('pause', false); show('end', false); show('title', true);
  $('hud').classList.remove('show');
  stopMusic();
}
function setPaused(p) {
  if (mode !== 'play' || game.over) return;
  game.paused = p;
  show('pause', p);
}

$('playBtn').onclick = startGame;
$('againBtn').onclick = startGame;
$('restartBtn').onclick = startGame;
$('quitBtn').onclick = toTitle;
$('endQuitBtn').onclick = toTitle;
$('howBtn').onclick = () => show('how', true);
$('howClose').onclick = () => show('how', false);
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
let nightK = 0;
const DUSK = new THREE.Color('#ffc89a'), MOON = new THREE.Color('#8fa6ff');
const FOG_DUSK = new THREE.Color('#9a86b8'), FOG_NIGHT = new THREE.Color('#2c2f5a');
let titleT = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  const time = clock.elapsedTime;
  if (mode === 'title') {
    titleT += dt;
    const a = titleT * 0.06;
    camera.position.set(Math.sin(a) * 30, 17, Math.cos(a) * 30 - 2);
    camera.lookAt(0, 0, -2);
  } else {
    game.update(dt);
    game.ui.frame(dt);
  }
  // Dusk deepens into night as the waves go on; crystals carry the light.
  const target = mode === 'title' ? 0.15 : game.night;
  nightK += (target - nightK) * Math.min(1, dt * 0.6);
  hemi.intensity = 1.1 - nightK * 0.55;
  sun.intensity = 2.4 - nightK * 1.5;
  sun.color.copy(DUSK).lerp(MOON, nightK);
  scene.fog.color.copy(FOG_DUSK).lerp(FOG_NIGHT, nightK);
  renderer.toneMappingExposure = 1.05 - nightK * 0.15;
  game.animate(dt, time);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
game.over = true; // idle board behind the title screen
loop();

$('loading').classList.remove('show');
$('title').classList.add('show');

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
