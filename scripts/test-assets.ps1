# Check that every sprite the Dex asks for exists locally (sprite ids come from the running Dex),
# that missing ones are also missing on play.pokemonshowdown.com, and that GIFs are animated.
# Needs the local server running (start.ps1) and network for the upstream comparison.
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode
$envCfg = Get-LocalEnv
$base = "http://$($envCfg.host):$($envCfg.port)/"
& node (Join-Path $Root 'tests\smoke\assets-coverage.mjs') $base (Join-Path $P.Assets 'sprites') (Join-Path $P.Reports 'results\assets-coverage.json')
if ($LASTEXITCODE -ne 0) { Write-Host 'Some sprites exist upstream but not locally: run scripts\build-assets.ps1' -ForegroundColor Red; exit 1 }
Write-Host 'Asset coverage OK.' -ForegroundColor Green
