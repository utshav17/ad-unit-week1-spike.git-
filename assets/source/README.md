# Sample 3D assets

Place `.glb` files here before running the compression pipeline.

## Quick download (recommended)

From the project root in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\download-samples.ps1
```

Or double-click `scripts\download-samples.bat`.

Or via npm (same URLs):

```powershell
npm run download:samples
```

## What gets downloaded

| File | Stand-in for | Typical size |
|------|--------------|--------------|
| `avocado.glb` | Simple product (easy) | ~0.8 MB |
| `damaged-helmet.glb` | Textured PBR product (medium) | ~3.6 MB |
| `flight-helmet.glb` | Complex reflective product (hard) | ~4.5 MB |

All three are CC-licensed Khronos glTF sample models.

## After download

```powershell
npm run pipeline
npm run serve -- --dir dist
```

Then open http://localhost:5173/
