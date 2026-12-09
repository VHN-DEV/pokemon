# Test the running local Dex: HTTP routing smoke test, then the browser functional suite
# (normal + with every non-local request blocked) and the same suite on the official site for reference.
# -Visual also compares screenshots with the official site. Results: docs\reports\results, docs\reports\screenshots
param([switch]$Visual, [switch]$SkipLive)
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode
$envCfg = Get-LocalEnv
$base = "http://$($envCfg.host):$($envCfg.port)/"
$out = Join-Path $P.Reports 'results'
New-Item -ItemType Directory -Force -Path $out | Out-Null
if (-not (Test-Path -LiteralPath (Join-Path $Root 'node_modules\playwright-core'))) { throw "Missing playwright-core. Run scripts\install.ps1" }

# --- HTTP smoke: routes of the Dex .htaccess, static files, 404 ---
$cases = @(
    @('', 200), @('pokemon/pikachu', 200), @('moves/thunderbolt', 200), @('abilities/levitate', 200),
    @('items/leftovers', 200), @('types/fire', 200), @('tiers/ou', 200), @('egggroups/monster', 200),
    @('categories/physical', 200), @('tags/', 200), @('articles/hazards', 200), @('.articles-cached/hazards.html', 200),
    @('client/data/pokedex.js', 200), @('client/js/battledata.js', 200), @('client/sprites/ani/pikachu.gif', 200),
    @('client/sprites/types/%3F%3F%3F.png', 200), @('client//sprites/itemicons/tm-normal.png', 200),
    @('client/audio/cries/pikachu.mp3', 200), @('does-not-exist.png', 404), @('pokedex', 302)
)
$smokeFail = 0
foreach ($c in $cases) {
    $code = & curl.exe -s -o NUL -w '%{http_code}' --max-redirs 0 ($base + $c[0])
    $ok = ([int]$code -eq $c[1])
    if (-not $ok) { $smokeFail++ }
    Write-Host ('{0} {1,-45} {2} (expected {3})' -f $(if ($ok) { 'PASS' } else { 'FAIL' }), ('/' + $c[0]), $code, $c[1]) -ForegroundColor $(if ($ok) { 'Green' } else { 'Red' })
}

# --- browser functional suite ---
$suite = Join-Path $Root 'tests\functional\dex-functional.mjs'
& node $suite $base (Join-Path $out 'functional-local.json'); $f1 = $LASTEXITCODE
& node $suite $base (Join-Path $out 'functional-local-offline.json') --block-external; $f2 = $LASTEXITCODE
if (-not $SkipLive) { & node $suite 'https://dex.pokemonshowdown.com/' (Join-Path $out 'functional-live.json') }
if ($Visual) { & node (Join-Path $Root 'tests\visual\compare.mjs') $base (Join-Path $P.Reports 'screenshots') }
if ($smokeFail -or $f1 -or $f2) { Write-Host "FAILED (smoke $smokeFail, functional $f1, offline $f2)" -ForegroundColor Red; exit 1 }
Write-Host 'All local tests passed.' -ForegroundColor Green
