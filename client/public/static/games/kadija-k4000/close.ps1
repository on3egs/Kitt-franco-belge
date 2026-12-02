$root = $PSScriptRoot
$portFile = Join-Path $root '.kadija-server.port'
$pidFile = Join-Path $root '.kadija-server.pid'
if (Test-Path $pidFile) {
  $procId = Get-Content $pidFile | Select-Object -First 1
  Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
  Remove-Item $pidFile -ErrorAction SilentlyContinue
}
if (Test-Path $portFile) {
  $port = [int](Get-Content $portFile | Select-Object -First 1)
  Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
  Remove-Item $portFile -ErrorAction SilentlyContinue
}
Write-Host "KADIJA K4000 arrêté."
