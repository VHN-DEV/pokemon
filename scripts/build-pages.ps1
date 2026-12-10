# Build the GitHub Pages copy of the site (.github\workflows\pages.yml) from public\ (run scripts\build-site.ps1 first).
#   - served under a path (-Base, default /pokemon/): src\web\pages-base.local.js gives it to the router and links;
#   - index.php becomes index.html (the search page) and 404.html (every other route: Pages serves 404.html
#     for unknown paths and the router shows the page from the URL);
#   - client\sprites, client\audio: only what the Dex uses (config\asset-mapping.json, sync), copied from assets\,
#     or with -FromRelease extracted from the newest backup set of the assets release (one part at a time);
#   - client\pokeapi\index.json = config\manifests\pokeapi-extras.json: the PokeAPI sets and PokeSprite icons
#     load from their source (6+ GB, over the 1 GB Pages limit).
#   -Out <folder>   default: .cache\pages
param([string]$Out, [string]$Base = '/pokemon/', [switch]$FromRelease)
. (Join-Path $PSScriptRoot '_common.ps1')
Add-Type -AssemblyName System.IO.Compression.FileSystem

if (-not $Out) { $Out = Join-Path $P.Cache 'pages' }
if ($Base -notmatch '^/([\w.-]+/)*$') { throw "-Base must look like /repo/ (got $Base)" }
$map = Get-AssetMapping
$mount = (Get-LocalEnv).clientMount
$idx = Join-Path $P.Public 'index.php'
if (-not (Test-Path -LiteralPath $idx)) { throw "No $idx. Run scripts\build-site.ps1" }

# --- site files: public\ without the asset junctions ---
Remove-GeneratedDir $Out
New-Item -ItemType Directory -Force -Path $Out | Out-Null
Get-ChildItem -LiteralPath $P.Public -Force | Where-Object { $_.Name -ne $mount -and $_.Name -ne 'index.php' } |
    ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $Out -Recurse -Force }
$outClient = Join-Path $Out $mount
New-Item -ItemType Directory -Force -Path $outClient | Out-Null
$mounts = @($map.mounts.PSObject.Properties | ForEach-Object Name)
Get-ChildItem -LiteralPath (Join-Path $P.Public $mount) -Force | Where-Object { $mounts -notcontains $_.Name } |
    ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $outClient -Recurse -Force }

# --- index.html, 404.html ---
$utf8 = New-Object Text.UTF8Encoding $false
$php = [IO.File]::ReadAllText($idx)
$m = [regex]::Match($php, '(?s)^(.*?)<\?php if \(.*?\) \{ \?>(.*?)<\?php \} else \{ \?>(.*?)<\?php \} \?>(.*)$')
if (-not $m.Success) { throw 'index.php is not the "search page / other page" template this script knows' }
$search = $m.Groups[2].Value.Replace("<?php echo htmlspecialchars(`$_REQUEST['q'] ?? '') ?>", '')
$page = @{ head = $m.Groups[1].Value; search = $search; other = $m.Groups[3].Value; tail = $m.Groups[4].Value }
if (($page.Values -join '') -match '<\?') { throw 'index.php has PHP this script does not handle' }
$tail = [regex]::Replace($page.tail, '(<script src="/js/router\.js)', "<script src=`"/js/pages-base.local.js`"></script>`n`t`$1")
if ($tail -eq $page.tail) { throw 'index.php has no js/router.js script tag; cannot add pages-base.local.js' }
# Stylesheets and scripts get the base path (links are left to pages-base.local.js).
$rebase = { param($s) [regex]::Replace($s, '(<script src=|<link rel="stylesheet" href=)"/(?!/)', "`$1`"$Base") }
$head = & $rebase $page.head
$tail = & $rebase $tail
[IO.File]::WriteAllText((Join-Path $Out 'index.html'), $head + $page.search + $tail, $utf8)
[IO.File]::WriteAllText((Join-Path $Out '404.html'), $head + $page.other + $tail, $utf8)

$js = [IO.File]::ReadAllText((Join-Path $P.Web 'pages-base.local.js')).Replace('__PAGES_BASE__', $Base)
[IO.File]::WriteAllText((Join-Path $Out 'js\pages-base.local.js'), $js, $utf8)
# Root-absolute image paths in the local scripts (dex-ux.local.js: /images/type-icons/)
Get-ChildItem -LiteralPath (Join-Path $Out 'js') -Filter '*.local.js' | ForEach-Object {
    $t = [IO.File]::ReadAllText($_.FullName)
    if ($t.Contains('src="/images/')) { [IO.File]::WriteAllText($_.FullName, $t.Replace('src="/images/', "src=`"$($Base)images/"), $utf8) }
}
# Client resources (Dex.resourcePrefix) under the base path
$cfgFile = Join-Path $outClient 'config\config.js'
$cfg = [IO.File]::ReadAllText($cfgFile)
$cfgPages = $cfg.Replace("location.host + '/$mount'", "location.host + '$Base$mount'")
if ($cfgPages -eq $cfg) { throw "$cfgFile has no client route override (src\web\client-config.local.js)" }
[IO.File]::WriteAllText($cfgFile, $cfgPages, $utf8)

$pokeapi = Join-Path $outClient 'pokeapi'
New-Item -ItemType Directory -Force -Path $pokeapi | Out-Null
Copy-Item -LiteralPath (Join-Path $P.Manifests 'pokeapi-extras.json') -Destination (Join-Path $pokeapi 'index.json')

# --- sprites and cries the Dex uses ---
$dirs = @($map.sync.spriteDirs | ForEach-Object { "sprites/$_/" }) + @($map.sync.audioDirs | ForEach-Object { "audio/$_/" })
$rootFiles = @($map.sync.spriteRootFiles | ForEach-Object { "sprites/$_" })
if ($FromRelease) {
    $headers = @{ 'User-Agent' = 'local-dex-mirror' }
    if ($env:GITHUB_TOKEN) { $headers.Authorization = "Bearer $env:GITHUB_TOKEN" }
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $release = Invoke-RestMethod -Uri $map.sources.assetsRelease -Headers $headers
    $set = Select-NewestSet @($release.assets | ForEach-Object name)
    if (-not $set) { throw "$($map.sources.assetsRelease) has no complete showdown-assets-<date>-<n>of<total>.zip set" }
    New-Item -ItemType Directory -Force -Path $P.Cache | Out-Null
    foreach ($name in $set) {
        $a = $release.assets | Where-Object { $_.name -eq $name }
        Write-Host ("==> {0} ({1:N0} MB)" -f $name, ($a.size / 1MB)) -ForegroundColor Cyan
        # relative output name: curl.exe cannot take non-ASCII paths from Windows PowerShell 5.1
        Push-Location -LiteralPath $P.Cache
        try { & curl.exe -fsSL -A 'local-dex-mirror' -o $name $a.browser_download_url } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw "Download failed: $name (curl exit $LASTEXITCODE)" }
        $zipPath = Join-Path $P.Cache $name
        $zip = [IO.Compression.ZipFile]::OpenRead($zipPath)
        try {
            foreach ($e in $zip.Entries) {
                $n = $e.FullName
                if (-not ($rootFiles -contains $n -or ($dirs | Where-Object { $n.StartsWith($_) }))) { continue }
                if ($n -match '(^|/)\.\.(/|$)|[\\:]' -or $n.EndsWith('/')) { throw "Unsafe zip entry: $n" }
                $dst = Join-Path $outClient ($n.Replace('/', '\'))
                [void][IO.Directory]::CreateDirectory((Split-Path -Parent $dst))
                [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $dst, $true)
            }
        } finally { $zip.Dispose() }
        Remove-Item -LiteralPath $zipPath
    }
} else {
    foreach ($d in $dirs + $rootFiles) {
        $src = Join-Path $P.Assets ($d.TrimEnd('/').Replace('/', '\'))
        if (-not (Test-Path -LiteralPath $src)) { throw "Missing $src (npm run restore:assets)" }
        $dst = Join-Path $outClient ($d.TrimEnd('/').Replace('/', '\'))
        [void][IO.Directory]::CreateDirectory((Split-Path -Parent $dst))
        Copy-Item -LiteralPath $src -Destination $dst -Recurse -Force
    }
}

$all = Get-ChildItem -LiteralPath $Out -Recurse -File -Force
$size = ($all | Measure-Object Length -Sum).Sum
Write-Host ("Pages site: {0} files, {1:N0} MB in {2}" -f $all.Count, ($size / 1MB), $Out) -ForegroundColor Green
if ($size -gt 1GB) { throw 'Over the 1 GB GitHub Pages limit' }
