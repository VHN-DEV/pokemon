# Restore vendor\showdown-assets from the zips made by scripts\backup-assets.ps1, without the original download links.
# Source, in order: -Path <zip files>; else the newest complete set in backup\; else that set downloaded into backup\
# from the GitHub release in config\asset-mapping.json (sources.assetsRelease).
# Only adds missing files; never overwrites. Afterwards `npm run build:site` links them into public\ if needed.
param([string[]]$Path)
. (Join-Path $PSScriptRoot '_common.ps1')
Add-Type -AssemblyName System.IO.Compression.FileSystem

$backupDir = Join-Path $Root 'backup'
$pattern = '^showdown-assets-(\d{8}-\d{6})-(\d+)of(\d+)\.zip$'
# File names of the newest set whose parts are all there, or $null.
function Select-NewestSet([string[]]$Names) {
    $sets = $Names | Where-Object { $_ -match $pattern } |
        Group-Object { [regex]::Match($_, $pattern).Groups[1].Value } | Sort-Object Name -Descending
    foreach ($s in $sets) {
        if ($s.Count -eq [int][regex]::Match($s.Group[0], $pattern).Groups[3].Value) { return @($s.Group | Sort-Object) }
    }
    return $null
}

if (-not $Path) {
    $set = Select-NewestSet @(Get-ChildItem -LiteralPath $backupDir -File -ErrorAction SilentlyContinue | ForEach-Object Name)
    if (-not $set) {
        $url = (Get-AssetMapping).sources.assetsRelease
        Write-Host "==> No complete backup in backup\, reading $url" -ForegroundColor Cyan
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        try { $release = Invoke-RestMethod -Uri $url -Headers @{ 'User-Agent' = 'local-dex-mirror' } }
        catch { throw "Cannot read $url ($($_.Exception.Message)). Is the release published and the repository public?" }
        $set = Select-NewestSet @($release.assets | ForEach-Object name)
        if (-not $set) { throw "The release has no complete showdown-assets-<date>-<n>of<total>.zip set" }
        New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
        foreach ($name in $set) {
            $a = $release.assets | Where-Object { $_.name -eq $name }
            $dst = Join-Path $backupDir $name
            if ([IO.File]::Exists($dst) -and (Get-Item -LiteralPath $dst).Length -eq $a.size) { continue }
            Write-Host ("==> Downloading {0} ({1:N0} MB)" -f $name, ($a.size / 1MB)) -ForegroundColor Cyan
            # relative output name: curl.exe cannot take non-ASCII paths from Windows PowerShell 5.1
            Push-Location -LiteralPath $backupDir
            try { & curl.exe -fsSL -C - -A 'local-dex-mirror' -o "$name.part" $a.browser_download_url } finally { Pop-Location }
            if ($LASTEXITCODE -ne 0) { throw "Download failed (curl exit $LASTEXITCODE); re-run to resume" }
            if ((Get-Item -LiteralPath "$dst.part").Length -ne $a.size) { throw "$name differs in size from the release; delete $dst.part and re-run" }
            Move-Item -LiteralPath "$dst.part" -Destination $dst
        }
    }
    $Path = $set | ForEach-Object { Join-Path $backupDir $_ }
}

$added = 0; $kept = 0
foreach ($zipPath in $Path) {
    Write-Host "==> Restoring from $zipPath" -ForegroundColor Cyan
    $zip = [IO.Compression.ZipFile]::OpenRead($zipPath)
    try {
        foreach ($e in $zip.Entries) {
            if ($e.FullName.EndsWith('/')) { continue }
            $parts = $e.FullName.Split('/')
            if ($parts -contains '..' -or $parts -contains '' -or $e.FullName -match '[\\:]') { throw "Unsafe zip entry: $($e.FullName)" }
            $dst = Join-Path $P.Assets ($parts -join '\')
            if ([IO.File]::Exists($dst)) { $kept++; continue }
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst) | Out-Null
            [IO.Compression.ZipFileExtensions]::ExtractToFile($e, "$dst.part", $true)
            [IO.File]::Move("$dst.part", $dst)
            $added++
        }
    } finally { $zip.Dispose() }
}
Write-Host "Restored $added files, kept $kept existing ($($P.Assets))" -ForegroundColor Green
