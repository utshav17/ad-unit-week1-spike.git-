# Week 1 Spike — Results & Go/No-Go Decision

> Fill this in as you run the pipeline. This document IS the Week 1 deliverable.

## Go / No-Go Scorecard

| Criterion | Pass threshold | Your result | Pass? |
| --- | --- | --- | --- |
| GLB compressed (typical product) | < 1 MB | | |
| Total HTML5 .zip | < 2 MB | | |
| Photo→3D visual quality (Meshy) | Ad-ready in 300x250 | | |
| Render in 300x250 | Recognizable, appealing | | |
| Load time (Slow 4G) | < 3 sec first render | | |

## Compression results (from results/compression-report.json)

| Model | Source MB | Final GLB KB | Tris before | Tris after | Under 1MB? |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
| | | | | | |
| | | | | | |

## HTML5 zip budget (from `npm run build:zip`)

| Asset | Size KB |
| --- | --- |
| ad.js (tree-shaken three) | |
| model.glb | |
| textures | |
| analytics.js | |
| index.html | |
| **ZIP TOTAL** | |

## Meshy photo→3D quality notes

| Category | Difficulty | Quality (1-5) | Ad-ready? | Notes |
| --- | --- | --- | --- | --- |
| sneaker | easy | | | |
| skincare bottle | medium | | | |
| electronics | medium | | | |
| jewelry | hard | | | |
| glass/reflective | hard | | | |

## Load time (Chrome DevTools, Slow 4G)

| Zip | First render (ms) | Under 3s? |
| --- | --- | --- |
| | | |

## Frozen pipeline settings (record exact values used)

- Target triangles: `COMPRESS_TARGET_TRIANGLES=`
- Texture max: `COMPRESS_TEXTURE_MAX=`
- Draco quantize (pos/normal/uv): `/ /`

## Screenshots

<!-- Drop before/after and 300x250 render screenshots here or in results/screenshots/ -->

## DECISION

- [ ] **GO** — proceed to Week 2 asset pipeline
- [ ] **PARTIAL GO** — IAB banners with pre-made GLB only; Meshy routed to Social Canvas
- [ ] **NO-GO** — reassess before any UI work

**Rationale:**

**If NO-GO, next experiments:**
