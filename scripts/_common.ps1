# Shared helpers, dot-sourced by every script:  . (Join-Path $PSScriptRoot '_common.ps1')
# Windows PowerShell 5.1 compatible. ASCII only (PS 5.1 reads BOM-less files as ANSI).
$ErrorActionPreference = 'Stop'

$Root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath

$P = @{
    Vendor    = Join-Path $Root 'vendor'
    Dex       = Join-Path $Root 'vendor\pokemon-showdown-dex'
    Client    = Join-Path $Root 'vendor\pokemon-showdown-client'
    Server    = Join-Path $Root 'vendor\pokemon-showdown'
    Node      = Join-Path $Root 'vendor\node'
    Assets    = Join-Path $Root 'assets'
    Web       = Join-Path $Root 'src\web'
    Tools     = Join-Path $Root 'src\tools'
    Router    = Join-Path $Root 'src\server\router.php'
    Public    = Join-Path $Root 'public'
    Cache     = Join-Path $Root '.cache'
    Staging   = Join-Path $Root '.cache\staging'
    Config    = Join-Path $Root 'config'
    Manifests = Join-Path $Root 'config\manifests'
    Reports   = Join-Path $Root 'docs\reports'
}
$P.ClientPlay = Join-Path $P.Client 'play.pokemonshowdown.com'

function Get-LocalEnv {
    $f = Join-Path $P.Config 'local.json'
    if (-not (Test-Path -LiteralPath $f)) { $f = Join-Path $P.Config 'local.example.json' }
    return (Get-Content -LiteralPath $f -Raw -Encoding UTF8 | ConvertFrom-Json)
}

function Get-AssetMapping {
    return (Get-Content -LiteralPath (Join-Path $P.Config 'asset-mapping.json') -Raw -Encoding UTF8 | ConvertFrom-Json)
}

# Put the project's portable Node 24 first on PATH for this process only (never system-wide).
function Use-ProjectNode {
    $exe = Join-Path $P.Node 'node.exe'
    if (-not (Test-Path -LiteralPath $exe)) { throw "Missing portable Node at $exe. Run scripts\install.ps1" }
    if (-not ($env:PATH.StartsWith($P.Node + ';'))) { $env:PATH = $P.Node + ';' + $env:PATH }
}

# Run a native command in a directory; throw on non-zero exit code.
function Invoke-Step([string]$Name, [string]$Dir, [scriptblock]$Cmd) {
    Write-Host "==> $Name" -ForegroundColor Cyan
    Push-Location -LiteralPath $Dir
    try {
        & $Cmd
        if ($LASTEXITCODE -ne 0) { throw "$Name failed (exit code $LASTEXITCODE)" }
    } finally { Pop-Location }
}

# Delete a generated directory (public\ or .cache\) WITHOUT following junctions
# (PS 5.1 Remove-Item -Recurse can delete through a junction into its target).
function Remove-GeneratedDir([string]$Dir) {
    if (-not (Test-Path -LiteralPath $Dir)) { return }
    $full = (Resolve-Path -LiteralPath $Dir).ProviderPath
    $allowed = @($P.Public, $P.Cache)
    if (-not ($allowed | Where-Object { $full -eq $_ -or $full.StartsWith($_ + '\') })) { throw "Refusing to delete $full (only public\ and .cache\ are generated)" }
    foreach ($e in [IO.Directory]::GetFileSystemEntries($full)) {
        $a = [IO.File]::GetAttributes($e)
        if ($a -band [IO.FileAttributes]::ReparsePoint) { [IO.Directory]::Delete($e) }      # junction: unlink only
        elseif ($a -band [IO.FileAttributes]::Directory) { Remove-GeneratedDir $e }
        else { [IO.File]::SetAttributes($e, 'Normal'); [IO.File]::Delete($e) }
    }
    [IO.Directory]::Delete($full)
}

# Zips of scripts\backup-assets.ps1 (showdown-assets-<date>-<n>of<total>.zip): the file names of the newest set
# whose parts are all in $Names, or $null.
function Select-NewestSet([string[]]$Names) {
    $pattern = '^showdown-assets-(\d{8}-\d{6})-(\d+)of(\d+)\.zip$'
    $sets = $Names | Where-Object { $_ -match $pattern } |
        Group-Object { [regex]::Match($_, $pattern).Groups[1].Value } | Sort-Object Name -Descending
    foreach ($s in $sets) {
        if ($s.Count -eq [int][regex]::Match($s.Group[0], $pattern).Groups[3].Value) { return @($s.Group | Sort-Object) }
    }
    return $null
}

# Directory junction (no admin needed). Replaces an existing junction, never a real directory.
function Set-Junction([string]$Link, [string]$Target) {
    if (Test-Path -LiteralPath $Link) {
        $it = Get-Item -LiteralPath $Link -Force
        if (-not ($it.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "$Link exists and is not a junction; refusing to replace it" }
        [IO.Directory]::Delete($Link)  # removes the link only, not the target
    }
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Link) | Out-Null
    New-Item -ItemType Junction -Path $Link -Target $Target | Out-Null
}
