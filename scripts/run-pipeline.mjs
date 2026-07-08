// One-shot orchestration for the critical path:
//   1. compress every GLB in assets/source/
//   2. build the vite ad bundle
//   3. build a zip for each compressed model and report budgets
//
// Usage: node scripts/run-pipeline.mjs
import { spawnSync } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { join, basename, extname } from 'node:path';

function run(cmd, args) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) {
    console.error(`Step failed: ${cmd} ${args.join(' ')}`);
    process.exit(r.status || 1);
  }
}

if (!existsSync('assets/source') || readdirSync('assets/source').filter((f) => f.endsWith('.glb')).length === 0) {
  console.error('No source GLBs. Run "npm run download:samples" first (or add your own).');
  process.exit(1);
}

run('node', ['scripts/compress-all.mjs']);
run('npx', ['vite', 'build']);

const compressed = readdirSync('assets/compressed').filter((f) => extname(f) === '.glb');
for (const f of compressed) {
  run('node', ['scripts/build-zip.mjs', join('assets/compressed', f)]);
}

console.log('\nPipeline complete. Zips are in output/. See results/ for reports.');
