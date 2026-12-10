# Sprites from PokeAPI/sprites (sources in config\asset-mapping.json); needs the local server running (start.ps1) and network.
#   1. fill sprites the Dex asks for that the official sprite tree lacks; each added file is recorded with its
#      source URL in config\manifests\pokeapi-sprites.json
#   2. download the extra animated sets shown on the Flavor tab by src\pokeapi-sprites.local.js
#      into vendor\showdown-assets\pokeapi (+ index.json)
#   3. download shiny box icons from msikma/pokesprite (search rows and Formes entry) into the same folder
# Never overwrites a file; re-run to retry failures.
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode
$envCfg = Get-LocalEnv
$map = Get-AssetMapping
$base = "http://$($envCfg.host):$($envCfg.port)/"
$extras = Join-Path $Root $map.mounts.pokeapi
& node (Join-Path $P.Src 'tools\fill-from-pokeapi.mjs') $base (Join-Path $P.Assets 'sprites') $map.sources.pokeapiSprites $map.sources.pokeapiPokemonCsv (Join-Path $P.Manifests 'pokeapi-sprites.json') $map.sources.pokeapiTrees $extras $map.sources.pokespriteBase $map.sources.pokespriteTrees
$failed = $LASTEXITCODE
# The site may have been built before the extras existed (build-site.ps1 skips missing mount targets).
if (Test-Path -LiteralPath $extras) { Set-Junction (Join-Path $P.Public "$($envCfg.clientMount)\pokeapi") $extras }
& (Join-Path $PSScriptRoot 'inventory.ps1')
if ($failed -ne 0) { Write-Warning "Some downloads failed (listed above). Re-run to retry; existing files are kept."; exit 1 }
