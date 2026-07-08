// Core compression pipeline for a single GLB.
// Order matters: weld -> dedup -> simplify (LOD) -> quantize -> Draco -> KTX2 textures.
//
// Usage:
//   node scripts/compress-glb.mjs assets/source/shoe.glb assets/compressed/shoe.glb
//
// Env overrides (see .env.example):
//   COMPRESS_TARGET_TRIANGLES  (default 50000)
//   COMPRESS_TEXTURE_MAX       (default 1024)
//   DRACO_QUANTIZE_POSITION    (default 14)
//   DRACO_QUANTIZE_NORMAL      (default 10)
//   DRACO_QUANTIZE_TEXCOORD    (default 12)

import 'dotenv/config';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  weld,
  dedup,
  prune,
  simplify,
  quantize,
  draco,
  textureCompress,
} from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const TARGET_TRIANGLES = Number(process.env.COMPRESS_TARGET_TRIANGLES || 50000);
const TEXTURE_MAX = Number(process.env.COMPRESS_TEXTURE_MAX || 1024);
// Texture codec. 'webp' works out of the box via sharp and is great for hitting
// the 2MB IAB payload. 'ktx2' gives GPU-memory wins but needs the toktx binary.
const TEXTURE_FORMAT = process.env.COMPRESS_TEXTURE_FORMAT || 'webp';
const TEXTURE_QUALITY = Number(process.env.COMPRESS_TEXTURE_QUALITY || 80);
const QP = Number(process.env.DRACO_QUANTIZE_POSITION || 14);
const QN = Number(process.env.DRACO_QUANTIZE_NORMAL || 10);
const QT = Number(process.env.DRACO_QUANTIZE_TEXCOORD || 12);

function mb(bytes) {
  return (bytes / 1024 / 1024).toFixed(3) + ' MB';
}
function kb(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}

// opts (all optional; fall back to env defaults):
//   targetTriangles, textureMax, textureFormat, textureQuality, qp, qn, qt
export async function compress(inputPath, outputPath, opts = {}) {
  const targetTriangles = Number(opts.targetTriangles ?? TARGET_TRIANGLES);
  const textureMax = Number(opts.textureMax ?? TEXTURE_MAX);
  const textureFormat = opts.textureFormat ?? TEXTURE_FORMAT;
  const textureQuality = Number(opts.textureQuality ?? TEXTURE_QUALITY);
  const qp = Number(opts.qp ?? QP);
  const qn = Number(opts.qn ?? QN);
  const qt = Number(opts.qt ?? QT);

  const t0 = Date.now();

  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'draco3d.encoder': await draco3d.createEncoderModule(),
      'draco3d.decoder': await draco3d.createDecoderModule(),
    });

  await MeshoptSimplifier.ready;

  const srcBytes = statSync(inputPath).size;
  const doc = await io.read(inputPath);

  const before = countTriangles(doc);

  await doc.transform(
    weld(),
    dedup(),
    prune(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.0, error: 0.001, target: targetTriangles }),
    // Resize + recompress textures. WebP (default) is handled by sharp with no
    // extra binaries and shrinks PNG/JPG dramatically.
    textureCompress({
      encoder: sharp,
      targetFormat: textureFormat,
      quality: textureQuality,
      resize: [textureMax, textureMax],
    }),
    quantize({
      quantizePosition: qp,
      quantizeNormal: qn,
      quantizeTexcoord: qt,
    }),
    draco(),
  );

  const after = countTriangles(doc);

  mkdirSync(dirname(outputPath), { recursive: true });
  await io.write(outputPath, doc);
  const outBytes = statSync(outputPath).size;

  const report = {
    input: inputPath,
    output: outputPath,
    sourceBytes: srcBytes,
    outputBytes: outBytes,
    trianglesBefore: before,
    trianglesAfter: after,
    reductionPct: ((1 - outBytes / srcBytes) * 100).toFixed(1) + '%',
    compressMs: Date.now() - t0,
    settings: { targetTriangles, textureMax, textureFormat, textureQuality, qp, qn, qt },
  };

  console.log('--- compression report ---');
  console.log(`  source   : ${mb(srcBytes)}  (${before.toLocaleString()} tris)`);
  console.log(`  output   : ${kb(outBytes)}  (${after.toLocaleString()} tris)`);
  console.log(`  reduction: ${report.reductionPct}`);
  console.log(`  under 1MB: ${outBytes < 1024 * 1024 ? 'YES' : 'NO'}`);

  return report;
}

function countTriangles(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      if (indices) tris += indices.getCount() / 3;
      else {
        const pos = prim.getAttribute('POSITION');
        if (pos) tris += pos.getCount() / 3;
      }
    }
  }
  return Math.round(tris);
}

// CLI entry
const isMain = import.meta.url === `file://${process.argv[1]}` ||
  import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/'));
if (isMain) {
  const [, , input, output] = process.argv;
  if (!input || !output) {
    console.error('Usage: node scripts/compress-glb.mjs <input.glb> <output.glb>');
    process.exit(1);
  }
  compress(input, output).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
