# One-click sample GLB downloader for Windows.
# Run from project root:
#   powershell -ExecutionPolicy Bypass -File scripts\download-samples.ps1
#
# Or double-click download-samples.bat

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dest = Join-Path $root 'assets\source'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$samples = [ordered]@{
  'avocado.glb'         = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb'
  'damaged-helmet.glb'  = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb'
  'flight-helmet.glb'   = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/FlightHelmet/glTF-Binary/FlightHelmet.glb'
}

Write-Host "`nDownloading sample GLBs to $dest`n" -ForegroundColor Cyan

foreach ($entry in $samples.GetEnumerator()) {
  $file = Join-Path $dest $entry.Key
  if (Test-Path $file) {
    $mb = [math]::Round((Get-Item $file).Length / 1MB, 2)
    Write-Host "  skip  $($entry.Key) (already exists, ${mb} MB)" -ForegroundColor Yellow
    continue
  }
  Write-Host "  fetch $($entry.Key) ..." -NoNewline
  Invoke-WebRequest -Uri $entry.Value -OutFile $file -UseBasicParsing
  $mb = [math]::Round((Get-Item $file).Length / 1MB, 2)
  Write-Host " ok (${mb} MB)" -ForegroundColor Green
}

Write-Host "`nFiles in assets\source\:" -ForegroundColor Cyan
Get-ChildItem $dest -Filter *.glb | ForEach-Object {
  $mb = [math]::Round($_.Length / 1MB, 2)
  Write-Host ("  {0,-22} {1,6} MB" -f $_.Name, $mb)
}

Write-Host "`nDone. Next: npm run pipeline`n" -ForegroundColor Cyan
