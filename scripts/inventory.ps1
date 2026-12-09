# Count all asset files on disk and write docs\reports\ASSET-INVENTORY.md + config\manifests\assets-manifest.json
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode
& node (Join-Path $P.Src 'tools\inventory.mjs') $Root
if ($LASTEXITCODE -ne 0) { throw "inventory failed (exit $LASTEXITCODE)" }
Write-Host "Wrote docs\reports\ASSET-INVENTORY.md" -ForegroundColor Green
