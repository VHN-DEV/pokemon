# Shallow-clone the four upstream repositories into vendor\ (skips any that exist),
# then record their state in config\manifests\upstream-versions.json.
. (Join-Path $PSScriptRoot '_common.ps1')
$repos = Get-Content -LiteralPath (Join-Path $P.Config 'upstreams.json') -Raw | ConvertFrom-Json
New-Item -ItemType Directory -Force -Path $P.Vendor | Out-Null
foreach ($r in $repos) {
    $dst = Join-Path $P.Vendor $r.dir
    if (Test-Path -LiteralPath $dst) { Write-Host "exists, skipping: $($r.dir)" -ForegroundColor DarkGray; continue }
    # autocrlf=false: the client's translation tooling only parses LF files
    Invoke-Step "clone $($r.url)" $P.Vendor { git -c core.autocrlf=false clone --depth 1 $r.url $r.dir }
    git -C $dst config core.autocrlf false
}
& (Join-Path $PSScriptRoot 'versions.ps1') -WriteManifest
