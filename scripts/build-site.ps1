# Build public\ (the web root) from the upstream Dex with its own build script.
#   .cache\staging\dex.pokemonshowdown.com   fresh copy of the Dex repo (vendor\ stays untouched)
#   .cache\staging\client, play.pokemonshowdown.com   junctions: the sibling layout the Dex build expects
#   node build (in staging)  -> index.php (routes + cache-busting hashes) and .articles-cached\
#   public\ = Dex files + client\ (files and data from config\asset-mapping.json + junctions to sprites/audio)
# Needs: scripts\build-data.ps1 (client built) and scripts\build-assets.ps1 (sprites).
. (Join-Path $PSScriptRoot '_common.ps1')
Use-ProjectNode
$envCfg = Get-LocalEnv
$map = Get-AssetMapping
$clientRoute = '{0}:{1}/{2}' -f $envCfg.host, $envCfg.port, $envCfg.clientMount

# cms/build requires 'showdown', resolved from the project's node_modules (staging is inside the project).
if (-not (Test-Path -LiteralPath (Join-Path $Root 'node_modules\showdown'))) { throw "Missing node module 'showdown'. Run scripts\install.ps1" }
if (-not (Test-Path -LiteralPath (Join-Path $P.ClientPlay 'js\battledata.js'))) { throw "Client is not built. Run scripts\build-data.ps1" }

# --- staging ---
$stDex = Join-Path $P.Staging 'dex.pokemonshowdown.com'
Remove-GeneratedDir $stDex
New-Item -ItemType Directory -Force -Path $stDex | Out-Null
Get-ChildItem -LiteralPath $P.Dex -Force | Where-Object { $_.Name -ne '.git' } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $stDex -Recurse -Force
}
Set-Junction (Join-Path $P.Staging 'client') $P.Client
Set-Junction (Join-Path $P.Staging 'play.pokemonshowdown.com') $P.ClientPlay
New-Item -ItemType Directory -Force -Path (Join-Path $stDex '.articles-cached') | Out-Null
$cfg = "exports.routes = {`n    root: '$($envCfg.routes.root)',`n    client: '$clientRoute',`n    replays: '$($envCfg.routes.replays)',`n};`n"
Set-Content -LiteralPath (Join-Path $stDex 'config\config.js') -Value $cfg -Encoding ASCII
# Local CSS overrides go in before the build so index.php's cache-busting hash covers them.
[IO.File]::AppendAllText((Join-Path $stDex 'theme\pokedex.css'), [IO.File]::ReadAllText((Join-Path $P.Web 'pokedex.local.css')), (New-Object Text.UTF8Encoding $false))
# Move/item/ability descriptions from Dex.text (src\web\dex-text.local.js), loaded right after battledata.js; hashed like the rest.
Copy-Item -LiteralPath (Join-Path $P.Web 'dex-text.local.js') -Destination (Join-Path $stDex 'js')
$tpl = Join-Path $stDex 'index.template.php'
$tplHtml = [IO.File]::ReadAllText($tpl)
$withText = [regex]::Replace($tplHtml, '(<script src="//play\.pokemonshowdown\.com/js/battledata\.js\?"></script>)', "`$1`n`t<script src=`"/js/dex-text.local.js?`"></script>")
if ($withText -eq $tplHtml) { throw 'index.template.php has no battledata.js script tag; cannot add dex-text.local.js' }
[IO.File]::WriteAllText($tpl, $withText, (New-Object Text.UTF8Encoding $false))
Invoke-Step 'Dex build (index.php + articles)' $stDex { node build }

# --- public ---
Remove-GeneratedDir $P.Public
New-Item -ItemType Directory -Force -Path $P.Public | Out-Null
foreach ($f in $map.dexFiles) {
    Copy-Item -LiteralPath (Join-Path $stDex $f) -Destination $P.Public -Recurse -Force
}
$pubClient = Join-Path $P.Public $envCfg.clientMount
$copies = @($map.client.files) + @($map.client.data | ForEach-Object { "data/$_" })
foreach ($c in $copies) {
    $src = Join-Path $P.ClientPlay $c
    if (-not (Test-Path -LiteralPath $src)) { throw "Missing client file: $src (run scripts\build-data.ps1)" }
    # Git symlinks are checked out on Windows as a text file holding the target path
    # (play.pokemonshowdown.com/config/config.js -> ../../config/config.js): copy the target.
    if ((Get-Item -LiteralPath $src).Length -lt 200) {
        $t = (Get-Content -LiteralPath $src -Raw).Trim()
        if ($t -match '^[\w./-]+$') {
            $resolved = Join-Path (Split-Path -Parent $src) $t
            if (Test-Path -LiteralPath $resolved -PathType Leaf) { $src = $resolved }
        }
    }
    $dst = Join-Path $pubClient $c
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst) | Out-Null
    Copy-Item -LiteralPath $src -Destination $dst -Force
}
# Local route override appended to the copied client config (src\web\client-config.local.js).
$override = (Get-Content -LiteralPath (Join-Path $P.Web 'client-config.local.js') -Raw).Replace('__CLIENT_MOUNT__', $envCfg.clientMount)
Add-Content -LiteralPath (Join-Path $pubClient 'config\config.js') -Value $override -Encoding ASCII

# No Showdown site header (Home/Pokedex/Replay/Strategy/Forum/Play): panels.js lays panels out
# from the top when .pfx-topbar is absent (go-left/right strips: src\web\pokedex.local.css).
$idx = Join-Path $P.Public 'index.php'
$html = [IO.File]::ReadAllText($idx)
$html = [regex]::Replace($html, '(?s)<div class="pfx-topbar">.*?(?=<div class="pfx-panel">)', '')
# Same-origin client URLs become root-relative so the site works on any host/port without a rebuild.
$html = $html.Replace("`"//$clientRoute/", "`"/$($envCfg.clientMount)/")
# Pokemon page additions, loaded right after the panel they extend: PokeAPI sprite sections and Shiny formes
# (src\web\pokeapi-sprites.local.js), base stats hexagon chart (src\web\stats-chart.local.js).
Copy-Item -LiteralPath (Join-Path $P.Web 'pokeapi-sprites.local.js'), (Join-Path $P.Web 'stats-chart.local.js') -Destination (Join-Path $P.Public 'js')
$withExtras = [regex]::Replace($html, '(<script src="/js/pokedex-pokemon\.js[^"]*"></script>)', "`$1`n`t<script src=`"/js/pokeapi-sprites.local.js`"></script>`n`t<script src=`"/js/stats-chart.local.js`"></script>")
if ($withExtras -eq $html) { throw 'index.php has no js/pokedex-pokemon.js script tag; cannot add the Pokemon page scripts' }
$html = $withExtras
# Search and list conveniences, loaded after the search panel they extend (src\web\dex-ux.local.js): result pages,
# sort direction, type/category filter chips, marks on what matched, learnset sections on the Pokemon page.
Copy-Item -LiteralPath (Join-Path $P.Web 'dex-ux.local.js') -Destination (Join-Path $P.Public 'js')
# Type symbols for the filter chips (src\web\type-icons, MIT: partywhale/pokemon-type-icons) and the ride formes' icons
# (src\web\ride-icons, made by src\tools\ride-icons.mjs)
Copy-Item -LiteralPath (Join-Path $P.Web 'type-icons'), (Join-Path $P.Web 'ride-icons') -Destination (Join-Path $P.Public 'images') -Recurse -Force
$withUx = [regex]::Replace($html, '(<script src="/js/pokedex-search\.js[^"]*"></script>)', "`$1`n`t<script src=`"/js/dex-ux.local.js`"></script>")
if ($withUx -eq $html) { throw 'index.php has no js/pokedex-search.js script tag; cannot add dex-ux.local.js' }
$html = $withUx
# Light/dark theme set before the page is drawn (no light flash): the stored choice, else the system's.
$themeJs = "<script>try{document.documentElement.setAttribute('data-theme',localStorage.getItem('dex-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))}catch(e){}</script>"
$withTheme = $html.Replace('</head>', "`t$themeJs`n</head>")
if ($withTheme -eq $html) { throw 'index.php has no </head>; cannot add the theme script' }
$html = $withTheme
[IO.File]::WriteAllText($idx, $html, (New-Object Text.UTF8Encoding $false))

foreach ($m in $map.mounts.PSObject.Properties) {
    if ($m.Name -eq '_comment') { continue }
    $target = Join-Path $Root $m.Value
    if (-not (Test-Path -LiteralPath $target)) { Write-Warning "Missing $target (run scripts\build-assets.ps1)"; continue }
    Set-Junction (Join-Path $pubClient $m.Name) $target
}
Write-Host "Site built at $($P.Public)" -ForegroundColor Green
