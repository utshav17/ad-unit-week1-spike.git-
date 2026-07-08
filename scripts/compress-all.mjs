// Compress every GLB in assets/source/ into assets/compressed/ and write a
// size table to results/compression-report.json. This is the "frozen pipeline"
// applied identically to all models (including Meshy outputs).
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { compress } from './compress-glb.mjs';

const SRC = 'assets/source';
const OUT = 'assets/compressed';

const files = readdirSync(SRC).filter((f) => extname(f).toLowerCase() === '.glb');
if (files.length === 0) {
  console.error(`No .glb files in ${SRC}. Run "npm run download:samples" or add your own.`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
mkdirSync('results', { recursive: true });

const reports = [];
for (const f of files) {
  const name = basename(f, '.glb');
  console.log(`\n=== ${name} ===`);
  const r = await compress(join(SRC, f), join(OUT, `${name}.glb`));
  reports.push(r);
}

writeFileSync('results/compression-report.json', JSON.stringify(reports, null, 2));
console.log('\nWrote results/compression-report.json');

const passing = reports.filter((r) => r.outputBytes < 1024 * 1024).length;
console.log(`\nSummary: ${passing}/${reports.length} models under 1MB.`);
