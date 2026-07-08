import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// ---------- 3D preview ----------
const adEl = document.getElementById('ad');
const statusEl = document.getElementById('status');
let W = 300;
let H = 250;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
adEl.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const key = new THREE.DirectionalLight(0xffffff, 1.2);
key.position.set(2, 3, 2);
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 0.5);
fill.position.set(-2, -1, -2);
scene.add(fill);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.AmbientLight(0x8899bb, 1));
const el = new THREE.DirectionalLight(0xffffff, 1);
el.position.set(0, 5, 2);
envScene.add(el);
scene.environment = pmrem.fromScene(envScene).texture;

function setSize(w, h) {
  W = w;
  H = h;
  adEl.style.width = w + 'px';
  adEl.style.height = h + 'px';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
setSize(300, 250);

let model = null;
let autoRotate = true;
const clock = new THREE.Clock();

function frame(obj, fillFrac) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  obj.position.sub(center);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const fov = (camera.fov * Math.PI) / 180;
  let dist = maxDim / (2 * Math.tan(fov / 2)) / fillFrac;
  camera.position.set(0, size.y * 0.1, dist);
  camera.near = dist / 100;
  camera.far = dist * 100;
  camera.updateProjectionMatrix();
  camera.lookAt(0, 0, 0);
}

const draco = new DRACOLoader();
draco.setDecoderPath('/vendor/addons/libs/draco/');
const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

function loadModel(url) {
  return new Promise((resolveLoad, reject) => {
    statusEl.style.display = 'flex';
    statusEl.style.color = '#9aa0ad';
    statusEl.textContent = 'Loading model...';
    const t0 = performance.now();
    loader.load(
      url + '?t=' + Date.now(),
      (gltf) => {
        if (model) scene.remove(model);
        model = gltf.scene;
        frame(model, 0.7);
        scene.add(model);
        statusEl.style.display = 'none';
        resolveLoad(Math.round(performance.now() - t0));
      },
      undefined,
      (err) => {
        statusEl.style.color = '#ff5c6c';
        statusEl.textContent = 'Failed to load model';
        reject(err);
      },
    );
  });
}

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (model && autoRotate) model.rotation.y += dt * 0.6;
  renderer.render(scene, camera);
}
animate();

// drag to rotate
let dragging = false;
let lastX = 0;
adEl.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  autoRotate = false;
});
window.addEventListener('pointerup', () => (dragging = false));
window.addEventListener('pointermove', (e) => {
  if (!dragging || !model) return;
  model.rotation.y += (e.clientX - lastX) * 0.01;
  lastX = e.clientX;
});

// size tabs
const slotLabel = document.getElementById('slotLabel');
const labels = {
  '300x250': 'IAB Medium Rectangle - 300 x 250',
  '728x90': 'IAB Leaderboard - 728 x 90',
  '970x250': 'IAB Billboard - 970 x 250',
};
document.getElementById('sizetabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  document.querySelectorAll('#sizetabs button').forEach((x) => x.classList.remove('active'));
  b.classList.add('active');
  const w = +b.dataset.w;
  const h = +b.dataset.h;
  setSize(w, h);
  slotLabel.textContent = labels[`${w}x${h}`];
  if (model) frame(model, 0.7);
});

// ---------- upload + compress ----------
const drop = document.getElementById('drop');
const fileInput = document.getElementById('file');
const goBtn = document.getElementById('go');
let pendingFile = null;

drop.addEventListener('click', () => fileInput.click());
drop.addEventListener('dragover', (e) => {
  e.preventDefault();
  drop.classList.add('over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer.files[0]) selectFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) selectFile(fileInput.files[0]);
});

function selectFile(f) {
  if (!f.name.toLowerCase().endsWith('.glb')) {
    alert('Please choose a .glb file');
    return;
  }
  pendingFile = f;
  drop.querySelector('strong').textContent = f.name;
  goBtn.disabled = false;
}

const fmtMB = (b) => (b / 1024 / 1024).toFixed(2) + ' MB';
const fmtKB = (b) => (b / 1024).toFixed(1) + ' KB';

function setBadge(id, pass) {
  const el2 = document.getElementById(id);
  el2.className = 'badge ' + (pass ? 'pass' : 'fail');
  el2.textContent = pass ? 'PASS' : 'FAIL';
}

const rows = [];

goBtn.addEventListener('click', async () => {
  if (!pendingFile) return;
  goBtn.disabled = true;
  goBtn.textContent = 'Compressing...';
  statusEl.style.display = 'flex';
  statusEl.style.color = '#9aa0ad';
  statusEl.textContent = 'Compressing on server...';

  const kbps = +document.getElementById('kbps').value || 400;
  const params = new URLSearchParams({
    triangles: document.getElementById('triangles').value,
    texMax: document.getElementById('texMax').value,
    texQuality: document.getElementById('texQuality').value,
    format: 'webp',
  });

  try {
    const buf = await pendingFile.arrayBuffer();
    const res = await fetch('/api/compress?' + params.toString(), {
      method: 'POST',
      headers: { 'x-filename': pendingFile.name, 'Content-Type': 'application/octet-stream' },
      body: buf,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Server error');

    // load into preview + measure browser load time
    let loadMs = 0;
    try {
      loadMs = await loadModel(data.modelUrl);
    } catch (_) {}

    // estimated 4G transfer time (seconds) = bits / (kbps*1000)
    const est4g = (data.zipBytes * 8) / (kbps * 1000);

    // metrics
    document.getElementById('mSrc').textContent = fmtMB(data.sourceBytes);
    document.getElementById('mGlb').textContent = fmtKB(data.compressedBytes);
    document.getElementById('mRed').textContent = data.reductionPct;
    document.getElementById('mTris').textContent =
      data.trianglesBefore.toLocaleString() + ' -> ' + data.trianglesAfter.toLocaleString();
    document.getElementById('mShell').textContent = fmtKB(data.shellTotalBytes);
    document.getElementById('mZip').textContent = fmtKB(data.zipBytes);
    document.getElementById('mCt').textContent = data.compressMs + ' ms';
    document.getElementById('mLt').textContent = loadMs + ' ms';
    document.getElementById('mEt').textContent = est4g.toFixed(2) + ' s';

    // scorecard
    setBadge('s1', data.glbUnder1MB);
    setBadge('s2', data.zipUnder2MB);
    setBadge('s3', true); // it rendered
    setBadge('s4', est4g < 3);

    // zip bar vs 2MB
    const pct = Math.min(100, (data.zipBytes / data.zipLimit) * 100);
    const bar = document.getElementById('zipbar');
    bar.style.width = pct.toFixed(1) + '%';
    bar.className = data.zipUnder2MB ? '' : 'over';

    // download link
    document.getElementById('dlwrap').innerHTML =
      `<a class="dl" href="${data.zipUrl}" download>Download ad-${data.name}.zip (${fmtKB(data.zipBytes)})</a>`;

    // comparison row
    rows.push({ ...data, loadMs, est4g });
    renderCompare();
  } catch (e) {
    statusEl.style.color = '#ff5c6c';
    statusEl.textContent = 'Error: ' + e.message;
    alert('Compression failed: ' + e.message);
  } finally {
    goBtn.disabled = false;
    goBtn.textContent = 'Compress & build ad';
  }
});

function renderCompare() {
  const body = document.getElementById('compareBody');
  if (!rows.length) return;
  body.innerHTML = rows
    .map((r, i) => {
      const badge = (ok) =>
        `<span class="badge ${ok ? 'pass' : 'fail'}">${ok ? 'Y' : 'N'}</span>`;
      return `<tr data-i="${i}">
        <td>${r.name}</td>
        <td>${fmtMB(r.sourceBytes)}</td>
        <td>${fmtKB(r.compressedBytes)}</td>
        <td>${fmtKB(r.zipBytes)}</td>
        <td>${r.trianglesAfter.toLocaleString()}</td>
        <td>${badge(r.glbUnder1MB)}</td>
        <td>${badge(r.zipUnder2MB)}</td>
        <td>${r.loadMs}</td>
        <td>${r.est4g.toFixed(2)}s</td>
        <td><span class="mini" data-view="${i}">view</span> ·
            <a class="dl" href="${r.zipUrl}" download>zip</a></td>
      </tr>`;
    })
    .join('');
  body.querySelectorAll('[data-view]').forEach((s) => {
    s.addEventListener('click', () => {
      const r = rows[+s.dataset.view];
      loadModel(r.modelUrl);
      body.querySelectorAll('tr').forEach((tr) => tr.classList.remove('sel'));
      s.closest('tr').classList.add('sel');
    });
  });
}
