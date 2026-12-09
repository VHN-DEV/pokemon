# Show the state of each upstream repo (remote, branch, commit, clone time, local changes).
# -WriteManifest also writes config\manifests\upstream-versions.json.
param([switch]$WriteManifest)
. (Join-Path $PSScriptRoot '_common.ps1')
$repos = Get-Content -LiteralPath (Join-Path $P.Config 'upstreams.json') -Raw | ConvertFrom-Json
$out = @()
foreach ($r in $repos) {
    $d = Join-Path $P.Vendor $r.dir
    if (-not (Test-Path -LiteralPath (Join-Path $d '.git'))) { Write-Warning "$($r.dir) not cloned"; continue }
    $clone = (git -C $d reflog show --date=iso --format='%gd|%gs' | Select-Object -Last 1)
    $changes = @(git -C $d status --porcelain --untracked-files=no)
    $o = [ordered]@{
        key            = $r.key
        role           = $r.role
        path           = "vendor/$($r.dir)"
        remote         = (git -C $d remote get-url origin)
        branch         = (git -C $d rev-parse --abbrev-ref HEAD)
        commit         = (git -C $d rev-parse HEAD)
        commitDate     = (git -C $d log -1 --format=%cI)
        subject        = (git -C $d log -1 --format=%s)
        shallow        = ((git -C $d rev-parse --is-shallow-repository) -eq 'true')
        clonedAt       = ($clone -replace '^HEAD@\{(.*)\}\|.*$', '$1')
        trackedChanges = $changes.Count
    }
    $out += New-Object PSObject -Property $o
}
$out | Format-Table key, branch, @{n = 'commit'; e = { $_.commit.Substring(0, 10) } }, commitDate, trackedChanges, shallow -AutoSize | Out-String -Width 200 | Write-Host
if ($WriteManifest) {
    # Never replace a complete manifest with a partial one.
    if ($out.Count -ne @($repos).Count) { throw "Not all upstream repos have a .git folder; upstream-versions.json was not written." }
    New-Item -ItemType Directory -Force -Path $P.Manifests | Out-Null
    $json = [ordered]@{ recordedAt = (Get-Date).ToString('o'); repositories = $out } | ConvertTo-Json -Depth 5
    [IO.File]::WriteAllText((Join-Path $P.Manifests 'upstream-versions.json'), $json, (New-Object Text.UTF8Encoding $false))
    Write-Host "Wrote config\manifests\upstream-versions.json" -ForegroundColor Green
}
