# Prepare the runtime assets the Dex uses (sprites, icons, cries) under vendor\showdown-assets.
#   1. download the official sprites.zip (only with -Download, or when it is missing)
#   2. extract it once to vendor\showdown-assets\sprites (never overwrites)
#   3. fetch files the official listings have but the zip lacks (-NoSync to skip; needs network)
#   4. run the inventory (scripts\inventory.ps1)
# The smogon/sprites repo (vendor\smogon-sprites) is kept as the source library;
# its build produces smogon.com's tree, not the play.pokemonshowdown.com tree the Dex reads.
param([switch]$Download, [switch]$NoSync)
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode
Add-Type -AssemblyName System.IO.Compression.FileSystem

$map = Get-AssetMapping
$zip = Join-Path $P.Assets 'sprites.zip'
$spritesDir = Join-Path $P.Assets 'sprites'
$audioDir = Join-Path $P.Assets 'audio'
New-Item -ItemType Directory -Force -Path $P.Assets, $audioDir | Out-Null

if ($Download -or -not (Test-Path -LiteralPath $zip)) {
    Write-Host "==> Downloading $($map.sources.spritesZip)" -ForegroundColor Cyan
    # relative output name: curl.exe cannot take non-ASCII paths from Windows PowerShell 5.1
    Push-Location -LiteralPath $P.Assets
    try { & curl.exe -sSL -C - -A 'Mozilla/5.0 (local-dex-mirror)' -o 'sprites.zip' $map.sources.spritesZip } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "Download failed (curl exit $LASTEXITCODE)" }
}

if (-not (Test-Path -LiteralPath $spritesDir)) {
    Write-Host "==> Extracting sprites.zip" -ForegroundColor Cyan
    $tmp = Join-Path $P.Assets '.extract-tmp'
    if (Test-Path -LiteralPath $tmp) { throw "$tmp exists from an interrupted run; inspect and remove it first" }
    # Entry by entry: names with characters Windows forbids (sprites/types/???.png) are stored
    # percent-encoded (%3F%3F%3F.png); src\router.php serves them back.
    # NTFS is case-insensitive: when a name has a lowercase twin (ani-shiny/unown-L.gif vs unown-l.gif)
    # the twin the Dex requests (lowercase, as on the Linux server) goes in the tree, the other to case-collisions\.
    $za = [IO.Compression.ZipFile]::OpenRead($zip)
    try {
        $names = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
        foreach ($e in $za.Entries) { [void]$names.Add($e.FullName) }
        foreach ($e in $za.Entries) {
            if ($e.FullName.EndsWith('/')) { continue }
            $parts = $e.FullName.Split('/') | ForEach-Object {
                [regex]::Replace($_, '[<>:"|?*]', { param($m) '%{0:X2}' -f [int][char]$m.Value })
            }
            if ($parts -contains '..') { throw "Unsafe zip entry: $($e.FullName)" }
            $base = $tmp
            if ($e.FullName -cne $e.FullName.ToLower() -and $names.Contains($e.FullName.ToLower())) {
                $base = Join-Path $P.Assets 'case-collisions'
                Write-Host "case collision, kept aside: $($e.FullName)" -ForegroundColor Yellow
            }
            $dst = Join-Path $base ($parts -join '\')
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst) | Out-Null
            [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $dst, ($base -ne $tmp))
        }
    } finally { $za.Dispose() }
    Move-Item -LiteralPath (Join-Path $tmp 'sprites') -Destination $spritesDir
    Remove-Item -LiteralPath $tmp -Recurse -Force
} else {
    Write-Host "==> sprites\ already extracted, keeping it" -ForegroundColor DarkGray
}

$failures = @()
if (-not $NoSync) {
    $mirror = Join-Path $P.Src 'tools\mirror-listing.mjs'
    $jobs = @()
    foreach ($d in $map.sync.spriteDirs) { $jobs += , @(($map.sources.spritesBase + $d + '/'), (Join-Path $spritesDir $d)) }
    foreach ($d in $map.sync.audioDirs) { $jobs += , @(($map.sources.audioBase + $d + '/'), (Join-Path $audioDir $d)) }
    foreach ($j in $jobs) {
        $out = & node $mirror $j[0] $j[1]
        Write-Host $out
        if ($LASTEXITCODE -ne 0) { $failures += $out }
    }
    $out = & node $mirror $map.sources.spritesBase $spritesDir @($map.sync.spriteRootFiles)
    Write-Host $out
    if ($LASTEXITCODE -ne 0) { $failures += $out }
}

& (Join-Path $PSScriptRoot 'inventory.ps1')
if ($failures.Count) {
    Write-Warning "Some downloads failed (listed above). Re-run to retry; existing files are kept."
    exit 1
}
