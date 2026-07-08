// Makes dist/ self-contained and ready to serve:
//   1. copies the Draco decoder into dist/draco/  (no CDN needed)
//   2. copies the chosen compressed model into dist/model.glb
//
// Usage:
//   node scripts/prepare-dist.mjs                       -> defaults to first model in assets/compressed
//   node scripts/prepare-dist.mjs avocado               -> uses assets/compressed/avocado.glb
//   node scripts/prepare-dist.mjs assets/compressed/x.glb
import {
  existsSync,
  mkdirSync,
  copyFileSync,
  readdirSync,
  statSync,
} from 'node:fs';
import { join, basename, extname } from 'node:path';

if (!existsSync('dist/index.html')) {
  console.error('dist/ not found. Run "npm run build:ad" first.');
  process.exit(1);
}

// --- 1. copy Draco decoder into dist/draco/ ---
const dracoSrc = 'node_modules/three/examples/jsm/libs/draco';
const dracoDest = 'dist/draco';
mkdirSync(dracoDest, { recursive: true });
let copied = 0;
for (const f of readdirSync(dracoSrc)) {
  const src = join(dracoSrc, f);
  if (statSync(src).isFile()) {
    copyFileSync(src, join(dracoDest, f));
    copied++;
  }
}
console.log(`Copied ${copied} Draco decoder files -> ${dracoDest}/`);

// --- 2. resolve which model to stage ---
let modelArg = process.argv[2];
let modelPath;
if (!modelArg) {
  const first = readdirSync('assets/compressed').find((f) => extname(f) === '.glb');
  if (!first) {
    console.error('No compressed models. Run "npm run compress:all" first.');
    process.exit(1);
  }
  modelPath = join('assets/compressed', first);
} else if (modelArg.endsWith('.glb') && existsSync(modelArg)) {
  modelPath = modelArg;
} else {
  const name = modelArg.replace(/\.glb$/, '');
  modelPath = join('assets/compressed', `${name}.glb`);
}

if (!existsSync(modelPath)) {
  console.error(`Model not found: ${modelPath}`);
  console.error('Available:', readdirSync('assets/compressed').filter((f) => f.endsWith('.glb')).join(', '));
  process.exit(1);
}

copyFileSync(modelPath, 'dist/model.glb');
const kb = (statSync('dist/model.glb').size / 1024).toFixed(1);
console.log(`Staged ${basename(modelPath)} -> dist/model.glb (${kb} KB)`);
console.log('\nReady. Run:  npm run serve -- --dir dist   then hard-refresh (Ctrl+Shift+R)');
