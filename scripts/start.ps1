# Start the local Dex: PHP built-in server, document root public\, router src\router.php
. (Join-Path $PSScriptRoot '_common.ps1')
$envCfg = Get-LocalEnv
$url = "http://$($envCfg.host):$($envCfg.port)/"
$pidFile = Join-Path $P.Cache 'server.pid'
$log = Join-Path $P.Cache 'php-server.log'
$router = Join-Path $P.Src 'router.php'

if (-not (Test-Path -LiteralPath (Join-Path $P.Public 'index.php'))) { throw "public\ is not built. Run scripts\build-site.ps1" }
if (-not (Test-Path -LiteralPath (Join-Path $P.Public 'client\sprites'))) { Write-Warning "public\client\sprites missing: sprites will not show. Run build-assets.ps1 then build-site.ps1" }
if (-not (Test-Path -LiteralPath $envCfg.php)) { throw "PHP not found at $($envCfg.php). Set 'php' in config\local.json" }

if (Test-Path -LiteralPath $pidFile) {
    $old = Get-Process -Id ([int](Get-Content -LiteralPath $pidFile)) -ErrorAction SilentlyContinue
    if ($old) { Write-Host "Already running (PID $($old.Id)): $url" -ForegroundColor Yellow; return }
    Remove-Item -LiteralPath $pidFile
}
$busy = Get-NetTCPConnection -LocalPort $envCfg.port -State Listen -ErrorAction SilentlyContinue
if ($busy) { throw "Port $($envCfg.port) is used by PID $($busy[0].OwningProcess). Stop it or change 'port' in config\local.json" }

New-Item -ItemType Directory -Force -Path $P.Cache | Out-Null
# -n: skip XAMPP's php.ini (its extension list prints warnings); the Dex only needs ctype, which is built in.
# Launched through cmd (ShellExecute, no -Redirect*) so php inherits none of this shell's handles:
# otherwise a caller that captures this script's output would wait for the server to exit.
$inner = '"{0}" -n -S {1}:{2} -t "{3}" "{4}" 1>>"{5}" 2>&1' -f $envCfg.php, $envCfg.host, $envCfg.port, $P.Public, $router, $log
$cmd = Start-Process -FilePath 'cmd.exe' -ArgumentList "/d /c `"$inner`"" -WindowStyle Hidden -PassThru
$proc = $null
for ($i = 0; $i -lt 20 -and -not $proc; $i++) {
    Start-Sleep -Milliseconds 250
    $c = Get-CimInstance Win32_Process -Filter "ParentProcessId = $($cmd.Id) AND Name = 'php.exe'"
    if ($c) { $proc = Get-Process -Id $c[0].ProcessId }
}
if (-not $proc) { throw "php.exe did not start. See .cache\php-server.log" }
Set-Content -LiteralPath $pidFile -Value $proc.Id -Encoding ASCII

for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
        $r = Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 5
        if ($r.StatusCode -eq 200) { Write-Host "Dex running (PID $($proc.Id)): $url" -ForegroundColor Green; return }
    } catch {}
    if ($proc.HasExited) { break }
}
throw "Server did not answer at $url. See .cache\php-server.log"
