import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Builds the IAB banner ad from spike/index.html into dist/.
// Goal: a tree-shaken, self-contained bundle. We inline everything so the
// final HTML5 zip is just index.html + model.glb + textures + analytics.
export default defineConfig({
  root: resolve(process.cwd(), 'spike'),
  base: './',
  build: {
    outDir: resolve(process.cwd(), 'dist'),
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 100000, // inline small assets to reduce request count
    rollupOptions: {
      input: resolve(process.cwd(), 'spike/index.html'),
      output: {
        // Keep names predictable for size reporting.
        entryFileNames: 'ad.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
    minify: 'esbuild',
  },
});
