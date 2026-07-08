// Interactive Ad Builder server.
// Upload any GLB in the browser -> it is compressed with the spike pipeline ->
// packaged into a real IAB HTML5 zip -> previewed in a 300x250 canvas with all
// the spike metrics printed on the page. Try many models and compare.
//
// Run:  npm run builder    then open http://localhost:5180/
import 'dotenv/config';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync, readdirSync, statSync, createReadStream } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, extname, resolve, basename } from 'node:path';
import { PassThrough } from 'node:stream';
import archiver from 'archiver';
import { compress } from './compress-glb.mjs';

const PORT = Number(process.env.BUILDER_PORT || 5180);
const ROOT = process.cwd();
const UPLOADS = join(ROOT, 'assets', 'uploads');
const COMPRESSED = join(ROOT, 'assets', 'compressed');
const OUTPUT = join(ROOT, 'output');
const THREE_ROOT = join(ROOT, 'node_modules', 'three');
const DRACO_SRC = join(THREE_ROOT, 'examples', 'jsm', 'libs', 'draco');

const IAB_LIMIT = 2 * 1024 * 1024;
const GLB_LIMIT = 1 * 1024 * 1024;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

// --- ensure the built ad shell (dist/ad.js + index.html) exists, since the zip
// packages it together with each model. Build once on startup if missing. ---
function ensureAdShell() {
  if (existsSync(join(ROOT, 'dist', 'ad.js')) && existsSync(join(ROOT, 'dist', 'index.html'))) {
    return;
  }
  console.log('Building ad shell (vite build)...');
  const r = spawnSync('npx', ['vite', 'build'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    cwd: ROOT,
  });
  if (r.status !== 0) {
    console.error('vite build failed. Run "npm run build:ad" manually, then restart.');
    process.exit(1);
  }
}

function sizeOf(path) {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
}

// Prevent path traversal in vendor routes.
function safeJoin(base, rel) {
  const p = resolve(base, rel);
  return p.startsWith(resolve(base)) ? p : null;
}

// Precompute the static "ad shell" byte sizes (everything in the zip except the model).
function shellSizes() {
  const parts = {
    'index.html': sizeOf(join(ROOT, 'dist', 'index.html')),
    'ad.js': sizeOf(join(ROOT, 'dist', 'ad.js')),
  };
  let draco = 0;
  if (existsSync(DRACO_SRC)) {
    for (const f of readdirSync(DRACO_SRC)) {
      const p = join(DRACO_SRC, f);
      if (statSync(p).isFile()) draco += statSync(p).size;
    }
  }
  parts['draco/'] = draco;
  return parts;
}

// Build a real, valid IAB zip for this model (in memory) and also save to output/.
function buildZip(modelPath, name) {
  return new Promise((resolvePromise, reject) => {
    const chunks = [];
    const pass = new PassThrough();
    pass.on('data', (c) => chunks.push(c));
    pass.on('end', async () => {
      const buf = Buffer.concat(chunks);
      await mkdir(OUTPUT, { recursive: true });
      await writeFile(join(OUTPUT, `ad-${name}.zip`), buf);
      resolvePromise(buf.length);
    });

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', reject);
    archive.pipe(pass);
    archive.file(join(ROOT, 'dist', 'index.html'), { name: 'index.html' });
    archive.file(join(ROOT, 'dist', 'ad.js'), { name: 'ad.js' });
    archive.file(modelPath, { name: 'model.glb' });
    if (existsSync(DRACO_SRC)) archive.directory(DRACO_SRC, 'draco');
    archive.finalize();
  });
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(body);
}

async function serveFile(res, filePath) {
  try {
    const info = await stat(filePath);
    if (info.isDirectory()) throw new Error('dir');
    res.writeHead(200, {
      'Content-Type': TYPES[extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = decodeURIComponent(url.pathname);

  try {
    // --- API: compress an uploaded GLB ---
    if (req.method === 'POST' && path === '/api/compress') {
      const filename = (req.headers['x-filename'] || 'model.glb').toString();
      const safe = basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.glb$/i, '') || 'model';
      const body = await readBody(req);
      if (!body.length) return sendJSON(res, 400, { error: 'Empty upload' });

      await mkdir(UPLOADS, { recursive: true });
      await mkdir(COMPRESSED, { recursive: true });
      const srcPath = join(UPLOADS, `${safe}.glb`);
      const outPath = join(COMPRESSED, `${safe}.glb`);
      await writeFile(srcPath, body);

      const opts = {
        targetTriangles: url.searchParams.get('triangles'),
        textureMax: url.searchParams.get('texMax'),
        textureQuality: url.searchParams.get('texQuality'),
        textureFormat: url.searchParams.get('format') || undefined,
      };
      // strip nulls so env defaults apply
      Object.keys(opts).forEach((k) => (opts[k] == null || opts[k] === '') && delete opts[k]);

      let report;
      try {
        report = await compress(srcPath, outPath, opts);
      } catch (e) {
        console.error(e);
        return sendJSON(res, 500, { error: 'Compression failed: ' + e.message });
      }

      const shell = shellSizes();
      const shellTotal = Object.values(shell).reduce((a, b) => a + b, 0);
      const zipBytes = await buildZip(outPath, safe);

      return sendJSON(res, 200, {
        name: safe,
        modelUrl: `/api/model/${safe}`,
        zipUrl: `/api/zip/${safe}`,
        sourceBytes: report.sourceBytes,
        compressedBytes: report.outputBytes,
        reductionPct: report.reductionPct,
        trianglesBefore: report.trianglesBefore,
        trianglesAfter: report.trianglesAfter,
        compressMs: report.compressMs,
        settings: report.settings,
        shell,
        shellTotalBytes: shellTotal,
        zipBytes,
        glbUnder1MB: report.outputBytes < GLB_LIMIT,
        zipUnder2MB: zipBytes < IAB_LIMIT,
        glbLimit: GLB_LIMIT,
        zipLimit: IAB_LIMIT,
      });
    }

    // --- serve compressed model ---
    if (path.startsWith('/api/model/')) {
      const name = basename(path).replace(/\.glb$/i, '');
      return serveFile(res, join(COMPRESSED, `${name}.glb`));
    }

    // --- download the built zip ---
    if (path.startsWith('/api/zip/')) {
      const name = basename(path).replace(/\.zip$/i, '');
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="ad-${name}.zip"`,
      });
      return createReadStream(join(OUTPUT, `ad-${name}.zip`)).pipe(res);
    }

    // --- vendor: three core + addons + draco (served locally, no CDN) ---
    // Serve the whole build/ dir so three.module.js can pull in ./three.core.js.
    if (path.startsWith('/vendor/three/')) {
      const p = safeJoin(join(THREE_ROOT, 'build'), path.replace('/vendor/three/', ''));
      return p ? serveFile(res, p) : (res.writeHead(403), res.end('Forbidden'));
    }
    if (path.startsWith('/vendor/addons/')) {
      const p = safeJoin(join(THREE_ROOT, 'examples', 'jsm'), path.replace('/vendor/addons/', ''));
      return p ? serveFile(res, p) : (res.writeHead(403), res.end('Forbidden'));
    }

    // --- builder static files ---
    if (path === '/' || path === '/index.html') {
      return serveFile(res, join(ROOT, 'builder', 'index.html'));
    }
    if (path === '/builder.js') {
      return serveFile(res, join(ROOT, 'builder', 'builder.js'));
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (e) {
    console.error(e);
    sendJSON(res, 500, { error: e.message });
  }
});

ensureAdShell();
server.listen(PORT, () => {
  const shell = shellSizes();
  console.log('\n  Ad Builder running');
  console.log(`  http://localhost:${PORT}/\n`);
  console.log('  Ad shell (fixed cost in every zip):');
  for (const [k, v] of Object.entries(shell)) {
    console.log(`    ${k.padEnd(12)} ${(v / 1024).toFixed(1)} KB`);
  }
  console.log('\n  Upload any .glb in the browser to compress + preview + measure.\n');
});
