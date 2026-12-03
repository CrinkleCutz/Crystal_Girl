import * as THREE from 'three';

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
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ---------- Title scene: Petra's secret garden at dusk ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2a4a4c');
scene.fog = new THREE.Fog('#2a4a4c', 18, 48);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight('#bfe8ff', '#3a2a40', 0.9));
const sun = new THREE.DirectionalLight('#ffc48a', 2.2);
sun.position.set(-10, 14, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(30, 48),
  new THREE.MeshStandardMaterial({ color: '#6f9a4a', roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Ruined tower
const stone = new THREE.MeshStandardMaterial({ color: '#d99a74', roughness: 0.95, flatShading: true });
const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 9, 10), stone);
tower.position.set(-7, 4.5, -12);
tower.castShadow = true;
scene.add(tower);
const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 3.6, 10),
  new THREE.MeshStandardMaterial({ color: '#8a7ad6', roughness: 0.8, flatShading: true }));
roof.position.set(-7, 10.8, -12);
roof.castShadow = true;
scene.add(roof);

// Trees
const leafMat = new THREE.MeshStandardMaterial({ color: '#3d6b45', roughness: 1, flatShading: true });
const trunkMat = new THREE.MeshStandardMaterial({ color: '#8a4b33', roughness: 1 });
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
  const r = 13 + Math.random() * 6;
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 3, 6), trunkMat);
  trunk.position.y = 1.5;
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2 + Math.random(), 0), leafMat);
  crown.position.y = 4;
  trunk.castShadow = crown.castShadow = true;
  t.add(trunk, crown);
  t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  scene.add(t);
}

// Crystal cluster centrepiece
const crystalColors = ['#ff9ec7', '#a99cf0', '#7fead8', '#c7b8ff'];
const crystals = [];
function makeCrystal(color, h) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55,
    roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92, flatShading: true });
  const body = new THREE.CylinderGeometry(0.42, 0.42, h, 6, 1);
  body.translate(0, h / 2, 0);
  const tip = new THREE.ConeGeometry(0.42, 0.8, 6, 1);
  tip.translate(0, h + 0.4, 0);
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(body, mat), new THREE.Mesh(tip, mat));
  grp.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return grp;
}
for (let i = 0; i < 11; i++) {
  const h = i === 0 ? 3.2 : 0.8 + Math.random() * 1.8;
  const c = makeCrystal(crystalColors[i % crystalColors.length], h);
  const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 0.7 + Math.random() * 1.6;
  c.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  c.rotation.set((Math.random() - 0.5) * (i ? 0.7 : 0.1), Math.random() * 3, (Math.random() - 0.5) * (i ? 0.7 : 0.1));
  c.scale.setScalar(i ? 0.8 : 1.1);
  c.userData.phase = Math.random() * 6.28;
  scene.add(c);
  crystals.push(c);
}
const glow = new THREE.PointLight('#d7b8ff', 18, 12, 2);
glow.position.set(0, 2.5, 0);
scene.add(glow);

// Fireflies
const ffCount = 70;
const ffGeo = new THREE.BufferGeometry();
const ffPos = new Float32Array(ffCount * 3);
const ffSeed = [];
for (let i = 0; i < ffCount; i++) {
  ffSeed.push([Math.random() * 20 - 10, 0.5 + Math.random() * 4, Math.random() * 20 - 10, Math.random() * 6.28]);
}
ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
const dot = document.createElement('canvas'); dot.width = dot.height = 64;
{ const g = dot.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#ffe9a6'); r.addColorStop(1, 'rgba(255,233,166,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
const ffMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: '#ffe9a6', size: 0.35, transparent: true, opacity: 0.9,
  blending: THREE.AdditiveBlending, depthWrite: false });
scene.add(new THREE.Points(ffGeo, ffMat));

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 62 : 45; // portrait phones need a wider view
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
function tick() {
  const t = clock.getElapsedTime();
  const a = t * 0.08;
  camera.position.set(Math.sin(a) * 10, 4.6, Math.cos(a) * 10);
  camera.lookAt(0, 2.2, 0);
  for (const c of crystals) {
    const e = 0.45 + Math.sin(t * 2 + c.userData.phase) * 0.2;
    c.children.forEach(m => (m.material.emissiveIntensity = e));
  }
  glow.intensity = 16 + Math.sin(t * 2) * 3;
  for (let i = 0; i < ffCount; i++) {
    const [x, y, z, p] = ffSeed[i];
    ffPos[i * 3] = x + Math.sin(t * 0.5 + p) * 1.2;
    ffPos[i * 3 + 1] = y + Math.sin(t * 0.9 + p * 2) * 0.5;
    ffPos[i * 3 + 2] = z + Math.cos(t * 0.4 + p) * 1.2;
  }
  ffGeo.attributes.position.needsUpdate = true;
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

$('loading').classList.remove('show');
$('title').classList.add('show');
$('playBtn').addEventListener('click', () => {
  $('playBtn').textContent = 'Coming soon…';
});
