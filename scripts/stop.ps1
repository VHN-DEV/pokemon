# Stop only the server started by start.ps1 (PID from .cache\server.pid, command line checked).
. (Join-Path $PSScriptRoot '_common.ps1')
$pidFile = Join-Path $P.Cache 'server.pid'
if (-not (Test-Path -LiteralPath $pidFile)) { Write-Host 'Not running (no .cache\server.pid).'; return }
$id = [int](Get-Content -LiteralPath $pidFile)
$p = Get-CimInstance Win32_Process -Filter "ProcessId = $id" -ErrorAction SilentlyContinue
if ($p -and $p.CommandLine -like '*router.php*' -and $p.CommandLine -like "*$($P.Public)*") {
    Stop-Process -Id $id -Force
    Write-Host "Stopped Dex server (PID $id)." -ForegroundColor Green
} elseif ($p) {
    Write-Warning "PID $id is not this project's server ($($p.Name)); not touching it."
} else {
    Write-Host "Process $id already gone."
}
Remove-Item -LiteralPath $pidFile
