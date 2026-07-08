// Vanilla Three.js banner renderer (no React) — this is exactly the shape
// Week 3 will ship as ad.js inside the IAB HTML5 zip. Keep imports minimal
// so the bundler tree-shakes to the ~150KB target.
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Clock,
  AmbientLight,
  DirectionalLight,
  Box3,
  Vector3,
  ACESFilmicToneMapping,
  SRGBColorSpace,
  PMREMGenerator,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { track } from './analytics.js';

// The model to load. build-zip renames the chosen compressed GLB to model.glb.
// During local dev you can point this at any file in the served folder.
const MODEL_URL = new URL('./model.glb', import.meta.url).href;

// Lighting presets — swap PRESET to compare at true 300x250 size.
const PRESETS = {
  studio: { key: 1.1, fill: 0.5, ambient: 0.55, bg: 0x111114 },
  daylight: { key: 1.4, fill: 0.7, ambient: 0.7, bg: 0x1a1c22 },
  dramatic: { key: 1.8, fill: 0.15, ambient: 0.25, bg: 0x000000 },
};
const PRESET = PRESETS.studio;

const container = document.getElementById('ad-300x250');
const loadingEl = document.getElementById('loading');
const ctaEl = document.getElementById('cta');

// Make any failure VISIBLE instead of an endless "Loading..." spinner.
function showStatus(msg, isError) {
  if (!loadingEl) return;
  loadingEl.style.display = 'flex';
  loadingEl.textContent = msg;
  loadingEl.style.color = isError ? '#ff6b6b' : '#888';
  loadingEl.style.padding = '10px';
  loadingEl.style.textAlign = 'center';
  loadingEl.style.lineHeight = '1.4';
}
// If nothing has rendered after 8s, tell the user where to look.
const loadTimeout = setTimeout(() => {
  if (!model) {
    showStatus('Still loading... check DevTools Console (F12) for errors.', true);
  }
}, 8000);
window.addEventListener('error', (e) => {
  showStatus('Error: ' + (e.message || 'see console'), true);
});

const WIDTH = 300;
const HEIGHT = 250;

const scene = new Scene();
const camera = new PerspectiveCamera(40, WIDTH / HEIGHT, 0.1, 100);
camera.position.set(0, 0, 3);

const renderer = new WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(WIDTH, HEIGHT, false);
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = SRGBColorSpace;
scene.background = null;
container.style.background = '#' + PRESET.bg.toString(16).padStart(6, '0');
container.appendChild(renderer.domElement);

// Lights only (no HDRI/skybox — too heavy for the 2MB budget).
const ambient = new AmbientLight(0xffffff, PRESET.ambient);
scene.add(ambient);
const key = new DirectionalLight(0xffffff, PRESET.key);
key.position.set(2, 3, 2);
scene.add(key);
const fill = new DirectionalLight(0xffffff, PRESET.fill);
fill.position.set(-2, -1, -2);
scene.add(fill);

// A tiny synthesized environment gives specular highlights without a texture.
const pmrem = new PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(makeEnvScene()).texture;

const clock = new Clock();
let model = null;
let autoRotate = true;

// --- interaction: drag to rotate, tap CTA ---
let dragging = false;
let lastX = 0;
let firedFirstInteraction = false;

container.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  autoRotate = false;
  markInteraction();
});
window.addEventListener('pointerup', () => (dragging = false));
window.addEventListener('pointermove', (e) => {
  if (!dragging || !model) return;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  model.rotation.y += dx * 0.01;
});

ctaEl.addEventListener('click', () => {
  track('cta_click');
  // In a real ad this would use the click macro / window.open.
  console.log('[ad] CTA clicked');
});

function markInteraction() {
  if (firedFirstInteraction) return;
  firedFirstInteraction = true;
  track('first_interaction');
}

// --- load model ---
const draco = new DRACOLoader();
// Self-hosted decoder (copied into ./draco/ next to the ad). No CDN dependency,
// so it works offline and behind proxies. Falls back to CDN only if you set
// window.__DRACO_CDN__ = true before this script runs.
const dracoPath = window.__DRACO_CDN__
  ? 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
  : new URL('./draco/', import.meta.url).href;
draco.setDecoderPath(dracoPath);
const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

track('ad_load');
const loadStart = performance.now();

console.log('[ad] loading model from', MODEL_URL);
console.log('[ad] draco decoder from', dracoPath);

loader.load(
  MODEL_URL,
  (gltf) => {
    clearTimeout(loadTimeout);
    model = gltf.scene;
    frameObject(model, camera, 0.7);
    scene.add(model);
    loadingEl.style.display = 'none';
    const ms = Math.round(performance.now() - loadStart);
    console.log(`[ad] model ready in ${ms}ms`);
    track('model_ready', { ms });
  },
  (progress) => {
    if (progress.total) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      showStatus(`Loading model... ${pct}%`);
    }
  },
  (err) => {
    clearTimeout(loadTimeout);
    showStatus('Failed to load model. See Console (F12).', true);
    console.error('[ad] load error', err);
    track('load_error');
  },
);

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (model && autoRotate) model.rotation.y += dt * 0.6;
  renderer.render(scene, camera);
}
animate();

// Center + scale the model so it fills ~fill fraction of the 300x250 frame.
function frameObject(object, cam, fillFraction) {
  const box = new Box3().setFromObject(object);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  object.position.sub(center);

  const maxDim = Math.max(size.x, size.y, size.z);
  const fov = (cam.fov * Math.PI) / 180;
  let dist = maxDim / (2 * Math.tan(fov / 2));
  dist = dist / fillFraction;
  cam.position.set(0, size.y * 0.1, dist);
  cam.near = dist / 100;
  cam.far = dist * 100;
  cam.updateProjectionMatrix();
  cam.lookAt(0, 0, 0);
}

// Minimal three-tone environment for reflections (no external texture).
function makeEnvScene() {
  const s = new Scene();
  const top = new DirectionalLight(0xffffff, 1.0);
  top.position.set(0, 5, 0);
  s.add(top);
  const side = new DirectionalLight(0xbfd4ff, 0.6);
  side.position.set(5, 0, 2);
  s.add(side);
  s.add(new AmbientLight(0x404050, 1.0));
  return s;
}
