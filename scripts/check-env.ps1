# Report the tools this project uses and whether they are usable. Changes nothing.
. (Join-Path $PSScriptRoot '_common.ps1')
$ErrorActionPreference = 'Continue'
$envCfg = Get-LocalEnv
function Show([string]$Name, [string]$Value, [bool]$Ok) {
    $c = 'Green'; if (-not $Ok) { $c = 'Yellow' }
    Write-Host ('{0,-22} {1}' -f $Name, $Value) -ForegroundColor $c
}
Show 'Project root' $Root (Test-Path -LiteralPath $Root)
if ($Root -match '[^\x00-\x7F]') { Show 'Root path' 'contains non-ASCII characters: curl/robocopy may fail from PowerShell 5.1' $false }
$drive = (Get-Item -LiteralPath $Root).PSDrive
Show 'Free space' ('{0:N1} GB on {1}:' -f ($drive.Free / 1GB), $drive.Name) ($drive.Free -gt 3GB)
$git = Get-Command git -ErrorAction SilentlyContinue
Show 'git' $(if ($git) { (git --version) } else { 'MISSING (required)' }) ([bool]$git)
$pn = Join-Path $P.Node 'node.exe'
Show 'portable node' $(if (Test-Path -LiteralPath $pn) { & $pn --version } else { 'missing -> scripts\install.ps1' }) (Test-Path -LiteralPath $pn)
$sn = Get-Command node -ErrorAction SilentlyContinue
Show 'system node (unused)' $(if ($sn) { (node --version) } else { '-' }) $true
$php = $envCfg.php
Show 'php' $(if (Test-Path -LiteralPath $php) { ((& $php -n -v | Select-Object -First 1) + $(if ((& $php -n -m) -contains 'ctype') { ' (ctype ok)' } else { ' (NO ctype: required)' })) } else { "missing: $php (set 'php' in config\local.json)" }) (Test-Path -LiteralPath $php)
$curl = Get-Command curl.exe -ErrorAction SilentlyContinue
Show 'curl.exe' $(if ($curl) { $curl.Source } else { 'MISSING' }) ([bool]$curl)
foreach ($t in 'magick', 'gifsicle', 'cwebp') {
    $c = Get-Command $t -ErrorAction SilentlyContinue
    Show "$t (optional)" $(if ($c) { $c.Source } else { 'not installed (only for building smogon/sprites, not needed by the Dex)' }) $true
}
foreach ($k in 'Dex', 'Client', 'Server', 'Sprites') {
    $d = $P[$k]
    Show "repo $k" $(if (Test-Path -LiteralPath (Join-Path $d '.git')) { git -C $d rev-parse --short HEAD } else { 'not cloned' }) (Test-Path -LiteralPath $d)
}
try { $null = Invoke-WebRequest -UseBasicParsing -Method Head https://github.com -TimeoutSec 10; Show 'github.com' 'reachable' $true } catch { Show 'github.com' 'unreachable' $false }
