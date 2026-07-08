// Zero-dependency static server for eyeballing the ad at true 300x250 and
// running the Slow-4G load test in Chrome DevTools.
//
// Usage:
//   node scripts/serve-spike.mjs            -> serves spike/ (dev)
//   node scripts/serve-spike.mjs --dir dist -> serves the built ad
//   node scripts/serve-spike.mjs --dir dist --port 8080
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';

const args = process.argv.slice(2);
const dirFlag = args.indexOf('--dir');
const portFlag = args.indexOf('--port');
const ROOT = resolve(dirFlag >= 0 ? args[dirFlag + 1] : 'spike');
const PORT = portFlag >= 0 ? Number(args[portFlag + 1]) : 5173;

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
};

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(req.url.split('?')[0]);
    if (path === '/') path = '/index.html';
    const filePath = join(ROOT, path);
    const info = await stat(filePath);
    if (info.isDirectory()) throw new Error('dir');
    const data = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, () => {
  console.log(`Serving ${ROOT} at full speed (no server-side throttling)`);
  console.log(`  http://localhost:${PORT}/`);
  console.log('  Tip: to measure the load-time gate, throttle to "Slow 4G" in');
  console.log('       Chrome DevTools > Network. Otherwise it loads at full speed.');
});
