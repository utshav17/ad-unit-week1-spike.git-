// Assemble the final IAB HTML5 .zip and report every file's size against the
// 2MB budget. Expects `npm run build:ad` (vite) to have produced dist/, and a
// chosen compressed model.
//
// Usage:
//   node scripts/build-zip.mjs assets/compressed/shoe.glb
//
// Produces: output/ad-<model>.zip  and prints a size budget table.

import {
  createWriteStream,
  mkdirSync,
  existsSync,
  copyFileSync,
  statSync,
  readdirSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import archiver from 'archiver';

// Copy the Draco decoder into dist/draco/ so the zip is fully self-contained
// (no CDN dependency at ad-serve time).
function stageDraco() {
  const src = 'node_modules/three/examples/jsm/libs/draco';
  const dest = 'dist/draco';
  if (!existsSync(src)) return;
  mkdirSync(dest, { recursive: true });
  for (const f of readdirSync(src)) {
    const p = join(src, f);
    if (statSync(p).isFile()) copyFileSync(p, join(dest, f));
  }
}

const modelPath = process.argv[2];
if (!modelPath || !existsSync(modelPath)) {
  console.error('Usage: node scripts/build-zip.mjs <compressed-model.glb>');
  console.error('Tip: run "npm run compress:all" first.');
  process.exit(1);
}
if (!existsSync('dist/index.html')) {
  console.error('dist/ not found. Run "npm run build:ad" first.');
  process.exit(1);
}

const modelName = basename(modelPath, '.glb');
mkdirSync('output', { recursive: true });

// Stage the model as model.glb next to the built ad so paths line up.
copyFileSync(modelPath, 'dist/model.glb');
stageDraco();

const zipPath = join('output', `ad-${modelName}.zip`);
const out = createWriteStream(zipPath);
const archive = archiver('zip', { zlib: { level: 9 } });

const IAB_LIMIT = 2 * 1024 * 1024;

out.on('close', () => {
  const total = archive.pointer();
  console.log('\n--- IAB HTML5 zip budget ---');
  reportDir('dist');
  console.log(`  ------------------------------`);
  console.log(`  ZIP TOTAL : ${(total / 1024).toFixed(1)} KB`);
  console.log(`  IAB LIMIT : 2048.0 KB`);
  console.log(`  RESULT    : ${total < IAB_LIMIT ? 'PASS (under 2MB)' : 'FAIL (over 2MB)'}`);
  console.log(`\nWrote ${zipPath}`);
});

archive.on('warning', (e) => console.warn(e));
archive.on('error', (e) => {
  throw e;
});

archive.pipe(out);
archive.directory('dist/', false);
archive.finalize();

function reportDir(dir, prefix = '') {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      reportDir(p, prefix + entry.name + '/');
    } else {
      const kb = (statSync(p).size / 1024).toFixed(1);
      console.log(`  ${(prefix + entry.name).padEnd(24)} ${kb.padStart(8)} KB`);
    }
  }
}
