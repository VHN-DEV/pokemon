# Update ONE upstream repository with a fast-forward pull. Refuses when there are local changes;
# never resets or cleans. Prints the commit before/after and refreshes upstream-versions.json.
#   .\scripts\update.ps1 -Repo Dex|Client|Server|Sprites      (npm run update -- -Repo Dex)
param([Parameter(Mandatory = $true)][ValidateSet('Dex', 'Client', 'Server', 'Sprites')][string]$Repo)
. (Join-Path $PSScriptRoot '_common.ps1')
$d = $P[$Repo]
if (-not (Test-Path -LiteralPath (Join-Path $d '.git'))) { throw "$d is not a git repository" }
$changes = @(git -C $d status --porcelain --untracked-files=no)
if ($changes.Count) { $changes | Write-Host; throw "$Repo has local changes to tracked files; not updating. Commit/stash them yourself first." }
$before = git -C $d rev-parse HEAD
git -C $d pull --ff-only
if ($LASTEXITCODE -ne 0) { throw "git pull --ff-only failed for $Repo (nothing was reset)" }
$after = git -C $d rev-parse HEAD
Write-Host "$Repo : $before -> $after" -ForegroundColor $(if ($before -eq $after) { 'DarkGray' } else { 'Green' })
if ($before -ne $after) { git -C $d log --oneline "$before..$after" | Select-Object -First 30 | Write-Host }
& (Join-Path $PSScriptRoot 'versions.ps1') -WriteManifest
switch ($Repo) {
    'Dex'     { Write-Host 'Next: npm run build:site' }
    'Sprites' { Write-Host 'Next: npm run inventory (the Dex serves the Showdown sprite tree: npm run build:assets)' }
    default   { Write-Host 'Next: npm run build' }
}
