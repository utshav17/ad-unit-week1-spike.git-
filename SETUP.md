# Setup & Run — Week 1 Spike

All source files are scaffolded. The steps below need a working terminal
(they were deferred because the shell was unresponsive during scaffolding).
Run them in order from the project root:

```
C:\Users\utsha\Projects\ad-unit-week1-spike
```

## 0. (once) Initialize git

```powershell
git init
git add -A
git commit -m "Week 1 spike scaffold"
```

## 1. Install dependencies

```powershell
npm install
```

If `sharp` or `meshoptimizer` native builds complain, ensure Node >= 18.18
and try `npm install --force`.

## 2. Add API keys

```powershell
Copy-Item .env.example .env
```

Then open `.env` and paste your `MESHY_API_KEY` (from https://www.meshy.ai → API Keys).
`.env` is gitignored — safe to store keys there.

## 3. Get test models

Download 3 CC-licensed sample GLBs automatically:

```powershell
npm run download:samples
```

…or drop your own product GLBs into `assets/source/` (shoe, bottle, electronics).

## 4. Run the critical-path pipeline (compress → build → zip)

```powershell
npm run pipeline
```

This will:
- compress every GLB in `assets/source/` → `assets/compressed/`
- write `results/compression-report.json`
- build the tree-shaken ad bundle to `dist/`
- produce `output/ad-<model>.zip` and print the 2MB budget table for each

To run steps individually:

```powershell
npm run compress:all
npm run build:ad
npm run build:zip assets/compressed/damaged-helmet.glb
```

## 5. Eyeball the ad at true 300x250 + load test

Dev preview (source):

```powershell
npm run serve
```

Built ad (what ships in the zip):

```powershell
npm run serve -- --dir dist
```

Open http://localhost:5173/ , then Chrome DevTools → Network → throttle
**Slow 4G** and hard-reload to measure first render time.

> Note: `dist/model.glb` is created by `build:zip`. If you only ran `build:ad`,
> copy a compressed model there first, e.g.
> `Copy-Item assets/compressed/damaged-helmet.glb dist/model.glb`.

## 6. Meshy photo→3D (parallel track)

Meshy's image-to-3D needs publicly reachable image URLs. Pass 3–6 angle URLs:

```powershell
npm run meshy -- sneaker https://.../front.jpg https://.../side.jpg https://.../back.jpg
```

The GLB lands in `assets/meshy/`. Copy it into `assets/source/` and re-run
`npm run compress:all` so it goes through the exact same frozen pipeline.

## 7. Record results

Fill in `results/WEEK1_RESULTS.md` — size tables, load times, Meshy quality
notes, screenshots, and the final GO / PARTIAL GO / NO-GO decision.

---

## What each file does

| Path | Purpose |
| --- | --- |
| `spike/index.html` | 300x250 IAB slot with DOM headline + CTA overlay |
| `spike/ad.js` | Vanilla Three.js renderer (drag-rotate, auto-spin, lighting presets) |
| `spike/analytics.js` | ~1KB tracking pixel stub (part of size budget) |
| `spike/manifest.json` | MRAID 3.0 stub for the HTML5 zip |
| `scripts/download-samples.mjs` | Fetch 3 CC-licensed sample GLBs |
| `scripts/compress-glb.mjs` | Single-file pipeline: weld→simplify→KTX2→quantize→Draco |
| `scripts/compress-all.mjs` | Runs the pipeline over all source GLBs + report |
| `scripts/build-zip.mjs` | Packages dist/ into an IAB zip + 2MB budget table |
| `scripts/run-pipeline.mjs` | Orchestrates compress → build → zip |
| `scripts/meshy-generate.mjs` | Photo→3D via Meshy API |
| `scripts/serve-spike.mjs` | Static server for preview + Slow 4G test |
| `results/WEEK1_RESULTS.md` | The Go/No-Go scorecard (the deliverable) |
