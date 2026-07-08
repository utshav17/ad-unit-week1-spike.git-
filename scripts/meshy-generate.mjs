// Meshy AI photo->3D: submits product photos to the multi-image endpoint,
// polls for completion, and downloads the resulting GLB into assets/meshy/.
//
// Prereqs:
//   1. Copy .env.example to .env and set MESHY_API_KEY
//   2. Put a category's photos in assets/photos/<category>/ (3-6 angles)
//
// Usage:
//   node scripts/meshy-generate.mjs sneaker
//   node scripts/meshy-generate.mjs sneaker https://url1.jpg https://url2.jpg
//
// Notes:
//   - Meshy's image-to-3D expects image URLs. If you pass local files, host
//     them first (e.g. a temporary upload) or use `npm run serve` and pass
//     the local URLs. Passing URLs directly is the simplest path.
import 'dotenv/config';
import { mkdirSync, createWriteStream, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const API_KEY = process.env.MESHY_API_KEY;
const API_BASE = process.env.MESHY_API_BASE || 'https://api.meshy.ai';

if (!API_KEY || API_KEY === 'your_meshy_api_key_here') {
  console.error('MESHY_API_KEY is not set. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const category = process.argv[2];
if (!category) {
  console.error('Usage: node scripts/meshy-generate.mjs <category> [imageUrl ...]');
  process.exit(1);
}

const imageUrls = process.argv.slice(3);
if (imageUrls.length === 0) {
  console.error(
    'No image URLs provided. Meshy image-to-3D needs publicly reachable image URLs.\n' +
      'Pass them as arguments, e.g.:\n' +
      '  node scripts/meshy-generate.mjs sneaker https://.../front.jpg https://.../side.jpg',
  );
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${API_KEY}`,
  'Content-Type': 'application/json',
};

async function createTask() {
  // Multi-image to 3D. Adjust endpoint/fields per current Meshy API docs.
  const res = await fetch(`${API_BASE}/openapi/v1/multi-image-to-3d`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      image_urls: imageUrls,
      should_remesh: true,
      should_texture: true,
      ai_model: 'meshy-5',
    }),
  });
  if (!res.ok) {
    throw new Error(`create failed ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return data.result || data.id;
}

async function pollTask(id) {
  const url = `${API_BASE}/openapi/v1/multi-image-to-3d/${id}`;
  for (let i = 0; i < 120; i++) {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`poll failed ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const status = data.status;
    process.stdout.write(`\r  status: ${status} (${data.progress ?? 0}%)   `);
    if (status === 'SUCCEEDED') {
      console.log('');
      return data;
    }
    if (status === 'FAILED' || status === 'CANCELED') {
      throw new Error(`task ${status}: ${JSON.stringify(data.task_error || {})}`);
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error('timed out after 10 minutes');
}

async function downloadGlb(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await new Promise((resolve, reject) => {
    const ws = createWriteStream(dest);
    ws.on('finish', resolve);
    ws.on('error', reject);
    ws.end(buf);
  });
  return buf.length;
}

(async () => {
  mkdirSync('assets/meshy', { recursive: true });
  console.log(`Submitting ${imageUrls.length} images for "${category}"...`);
  const id = await createTask();
  console.log(`  task id: ${id}`);
  const result = await pollTask(id);

  const glbUrl = result.model_urls?.glb;
  if (!glbUrl) {
    console.error('No GLB URL in result:', JSON.stringify(result, null, 2));
    process.exit(1);
  }
  const dest = join('assets/meshy', `${category}.glb`);
  const bytes = await downloadGlb(glbUrl, dest);
  console.log(`Saved ${dest} (${(bytes / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`\nNext: copy into assets/source/ and run "npm run compress:all"`);
})().catch((e) => {
  console.error('\n' + e.message);
  process.exit(1);
});
