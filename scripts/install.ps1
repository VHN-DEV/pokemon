# Install the toolchain and Node packages. Nothing is installed system-wide.
#   - portable Node.js (version in config\toolchain.json) -> vendor\node (SHA256 verified)
#   - npm ci in pokemon-showdown and pokemon-showdown-client (exact lockfiles, not modified)
#   - npm install in the project root: showdown (Dex cms build), playwright-core (tests)
. (Join-Path $PSScriptRoot '_common.ps1')
$ver = (Get-Content -LiteralPath (Join-Path $P.Config 'toolchain.json') -Raw | ConvertFrom-Json).node

if (-not (Test-Path -LiteralPath (Join-Path $P.Node 'node.exe'))) {
    $name = "node-$ver-win-x64"
    New-Item -ItemType Directory -Force -Path $P.Vendor | Out-Null
    $zip = Join-Path $P.Vendor "$name.zip"
    Write-Host "==> Downloading Node $ver (portable)" -ForegroundColor Cyan
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$ver/$name.zip" -OutFile $zip
    $sums = (Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$ver/SHASUMS256.txt").Content
    $h = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLower()
    if ($sums -notmatch "$h\s+$name.zip") { Remove-Item -LiteralPath $zip; throw "SHA256 mismatch for $name.zip" }
    Expand-Archive -LiteralPath $zip -DestinationPath $P.Vendor
    Rename-Item -LiteralPath (Join-Path $P.Vendor $name) 'node'
    Remove-Item -LiteralPath $zip
}
Use-ProjectNode
Write-Host "node $(node --version), npm $(npm --version)"

foreach ($repo in @($P.Server, $P.Client)) {
    if (-not (Test-Path -LiteralPath (Join-Path $repo 'node_modules'))) {
        Invoke-Step "npm ci in $(Split-Path -Leaf $repo)" $repo { npm ci --no-audit --no-fund }
    } else { Write-Host "node_modules present in $(Split-Path -Leaf $repo), skipping" -ForegroundColor DarkGray }
}
Invoke-Step 'npm install (project root)' $Root { npm install --no-audit --no-fund }
