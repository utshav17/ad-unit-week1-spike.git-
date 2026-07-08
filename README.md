# Ad Unit — Week 1 Spike

Go/No-Go technical spike for the 3D Ad Unit Platform.

**The question this answers:** Can a compressed 3D product render inside a
**300x250 IAB banner** under **2MB total payload**, load in **under 3s on Slow 4G**,
and can **Meshy photo→3D** produce ad-acceptable quality?

If yes → proceed to the Week 2 asset pipeline. If no → reassess before building UI.

## Interactive builder (easiest way to test your own models)

```powershell
npm install
npm run builder
```

Open **http://localhost:5180/**, drag in any `.glb`, and you get:

- the compressed IAB ad rendered live in 300x250 (also 728x90 / 970x250)
- a spike scorecard (GLB < 1MB, zip < 2MB, renders, est. 4G load < 3s)
- full metrics (source vs compressed, triangles, zip total, load time)
- a downloadable `ad-<name>.zip`
- a comparison table so you can try many models side by side

Adjust target triangles / texture size / quality in the left panel and
re-compress to compare. This is the fastest way to validate the spike with
your own GLB files.

## Batch / CLI workflow

See **[SETUP.md](SETUP.md)** for full instructions. TL;DR:

```powershell
npm install
npm run download:samples
npm run pipeline
npm run serve -- --dir dist
```

Then fill in **[results/WEEK1_RESULTS.md](results/WEEK1_RESULTS.md)**.

## Structure

```
ad-unit-week1-spike/
  spike/            bare vanilla-Three.js ad (index.html, ad.js, analytics.js)
  scripts/          compression pipeline, zip packager, Meshy, sample downloader
  assets/
    source/         raw GLBs (downloaded or your own)
    compressed/     pipeline output
    meshy/          Meshy photo->3D outputs
    photos/         product photo sets for Meshy
  results/          WEEK1_RESULTS.md scorecard + reports
  dist/             built ad bundle (generated)
  output/           final IAB zips (generated)
```

## Scope guardrails (intentionally NOT here)

No Remix, no Supabase, no auth, no Stripe, no upload UI. This is a lab
experiment producing a written scorecard — not product code. Product
integration begins in Week 2 **only if this spike passes.**
