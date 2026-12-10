# Fill sprites the Dex asks for that the official sprite tree lacks, from PokeAPI/sprites
# (sources in config\asset-mapping.json). Never overwrites; every added file is recorded with its source URL
# in config\manifests\pokeapi-sprites.json. Needs the local server running (start.ps1) and network.
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode
$envCfg = Get-LocalEnv
$map = Get-AssetMapping
$base = "http://$($envCfg.host):$($envCfg.port)/"
& node (Join-Path $P.Src 'tools\fill-from-pokeapi.mjs') $base (Join-Path $P.Assets 'sprites') $map.sources.pokeapiSprites $map.sources.pokeapiPokemonCsv (Join-Path $P.Manifests 'pokeapi-sprites.json')
if ($LASTEXITCODE -ne 0) { Write-Warning "Some downloads failed (listed above). Re-run to retry; existing files are kept."; exit 1 }
& (Join-Path $PSScriptRoot 'inventory.ps1')
