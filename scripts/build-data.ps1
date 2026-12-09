# Build the Pokedex data with the official tooling and check it.
#   1. pokemon-showdown:        node build                   -> dist\ (gitignored)
#   2. pokemon-showdown-client: node build full --no-update  -> play.pokemonshowdown.com\data, js\ (gitignored)
#      (the client reads the server through the junction caches\pokemon-showdown)
#   3. load every data file the Dex uses (config\asset-mapping.json) and count the records
# Then run scripts\build-site.ps1 to publish it to public\.
param([switch]$SkipUpstreamBuild)
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode

# The client expects the server at caches\pokemon-showdown and the Dex at ..\dex.pokemonshowdown.com (articles).
Set-Junction (Join-Path $P.Client 'caches\pokemon-showdown') $P.Server
Set-Junction (Join-Path $P.Vendor 'dex.pokemonshowdown.com') $P.Dex

if (-not $SkipUpstreamBuild) {
    Invoke-Step 'Build pokemon-showdown (server data)' $P.Server { node build }
    Invoke-Step 'Build pokemon-showdown-client (indexes, learnsets, TS)' $P.Client { node build full --no-update }
}

$map = Get-AssetMapping
$dataDir = Join-Path $P.ClientPlay 'data'
$check = @'
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = process.argv[2]; const files = process.argv.slice(3);
const sandbox = {exports: {}, window: {}}; sandbox.global = sandbox; vm.createContext(sandbox);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sandbox, {filename: f});
const e = Object.assign({}, sandbox.exports, sandbox.window);
const n = k => e[k] ? Object.keys(e[k]).length : 0;
console.log(JSON.stringify({pokedex: n('BattlePokedex'), moves: n('BattleMovedex'), items: n('BattleItems'),
  abilities: n('BattleAbilities'), types: n('BattleTypeChart'), learnsets: n('BattleLearnsets'),
  aliases: n('BattleAliases'), searchIndex: (e.BattleSearchIndex || []).length}));
if (!n('BattlePokedex') || !n('BattleMovedex') || !n('BattleItems') || !n('BattleAbilities')) process.exit(1);
'@
New-Item -ItemType Directory -Force -Path $P.Cache | Out-Null
$tmp = Join-Path $P.Cache 'check-data.js'
Set-Content -LiteralPath $tmp -Value $check -Encoding ASCII
$counts = & node $tmp $dataDir @($map.client.data)
if ($LASTEXITCODE -ne 0) { throw "Data check failed: $counts" }
Write-Host "Data OK: $counts" -ForegroundColor Green
