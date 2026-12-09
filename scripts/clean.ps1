# Remove regenerable output only: public\ and .cache\staging. Junctions are unlinked, never
# followed: vendor\ (sources, sprites, audio) is not touched. Rebuild with: npm run build
. (Join-Path $PSScriptRoot '_common.ps1')
if (Test-Path -LiteralPath (Join-Path $P.Cache 'server.pid')) { throw 'The local server is running; stop it first (npm run stop)' }
foreach ($t in @($P.Public, $P.Staging)) {
    if (Test-Path -LiteralPath $t) { Remove-GeneratedDir $t; Write-Host "removed $t" }
}
Write-Host 'Rebuild with: npm run build' -ForegroundColor Green
