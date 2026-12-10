# Pack the downloaded assets (vendor\showdown-assets: sprites, PokeAPI sets, cries) into zips of at most 1.5 GiB
# (GitHub release assets must be under 2 GiB), named showdown-assets-<date>-<n>of<total>.zip.
# scripts\restore-assets.ps1 restores them without the original download links; upload all parts to the GitHub
# release in config\asset-mapping.json (sources.assetsRelease) so that a fresh clone gets them too.
# sprites.zip is left out: sprites\ already holds everything extracted from it. Images are already compressed,
# so entries are stored, not deflated.
#   -Dir <folder>   default: backup\ (gitignored)
param([string]$Dir)
. (Join-Path $PSScriptRoot '_common.ps1')
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

if (-not $Dir) { $Dir = Join-Path $Root 'backup' }
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$files = Get-ChildItem -LiteralPath $P.Assets -Recurse -File |
    Where-Object { $_.FullName -ne (Join-Path $P.Assets 'sprites.zip') -and $_.Name -notlike '*.part' } |
    Sort-Object FullName
$parts = New-Object 'System.Collections.Generic.List[object]'
$cur = New-Object 'System.Collections.Generic.List[object]'; $size = 0
foreach ($f in $files) {
    if ($cur.Count -and $size + $f.Length -gt 1.5GB) { $parts.Add($cur); $cur = New-Object 'System.Collections.Generic.List[object]'; $size = 0 }
    $cur.Add($f); $size += $f.Length
}
if ($cur.Count) { $parts.Add($cur) }

$stamp = '{0:yyyyMMdd-HHmmss}' -f (Get-Date)
for ($i = 0; $i -lt $parts.Count; $i++) {
    $out = Join-Path $Dir ('showdown-assets-{0}-{1}of{2}.zip' -f $stamp, ($i + 1), $parts.Count)
    Write-Host "==> Packing $($parts[$i].Count) files into $out" -ForegroundColor Cyan
    $zip = [IO.Compression.ZipFile]::Open("$out.part", 'Create')
    try {
        foreach ($f in $parts[$i]) {
            $name = $f.FullName.Substring($P.Assets.Length + 1).Replace('\', '/')
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $name, [IO.Compression.CompressionLevel]::NoCompression)
        }
    } finally { $zip.Dispose() }
    # Read it back before calling it a backup.
    $check = [IO.Compression.ZipFile]::OpenRead("$out.part")
    try { $n = $check.Entries.Count } finally { $check.Dispose() }
    if ($n -ne $parts[$i].Count) { throw "$out has $n entries, expected $($parts[$i].Count); kept as $out.part for inspection" }
    Move-Item -LiteralPath "$out.part" -Destination $out
    Write-Host ("    OK: {0} files, {1:N0} MB" -f $n, ((Get-Item -LiteralPath $out).Length / 1MB)) -ForegroundColor Green
}
Write-Host "Backup done: $($parts.Count) part(s), $($files.Count) files in $Dir" -ForegroundColor Green
