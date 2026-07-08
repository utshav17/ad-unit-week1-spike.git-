// Downloads 3 CC-licensed sample product GLBs into assets/source/ so the
// compression pipeline can be validated without hunting for models.
//
// These come from the Khronos glTF-Sample-Assets repo (permissive licenses).
// Swap them for real product GLBs (shoe, bottle, electronics) when available.
import { mkdirSync, createWriteStream, existsSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'assets/source';
mkdirSync(SRC, { recursive: true });

// name -> URL. Chosen for varied poly/texture complexity.
const SAMPLES = {
  // Compact, textured PBR object (stands in for "electronics").
  'damaged-helmet':
    'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb',
  // Higher-poly, reflective (stands in for a "hard" product).
  'flight-helmet-src':
    'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/FlightHelmet/glTF-Binary/FlightHelmet.glb',
  // Small, simple geometry (stands in for an "easy" product).
  'avocado':
    'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb',
};

async function download(name, url) {
  const dest = join(SRC, `${name}.glb`);
  if (existsSync(dest)) {
    console.log(`skip  ${name} (already exists)`);
    return;
  }
  process.stdout.write(`fetch ${name} ... `);
  const res = await fetch(url);
  if (!res.ok) {
    console.log(`FAILED (${res.status})`);
    return;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await new Promise((resolve, reject) => {
    const ws = createWriteStream(dest);
    ws.on('finish', resolve);
    ws.on('error', reject);
    ws.end(buf);
  });
  console.log(`ok (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
}

for (const [name, url] of Object.entries(SAMPLES)) {
  try {
    await download(name, url);
  } catch (e) {
    console.log(`ERROR ${name}: ${e.message}`);
  }
}
console.log('\nDone. Sample GLBs are in assets/source/.');
