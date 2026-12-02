Set-Location $PSScriptRoot
$root = $PSScriptRoot
$port = 8765
function Test-PortFree([int] $candidate) {
  $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $candidate)
  try { $listener.Start(); $listener.Stop(); return $true } catch { return $false }
}
while (-not (Test-PortFree $port)) { $port++ }
Set-Content -Path (Join-Path $root '.kadija-server.port') -Value $port
Write-Host "KADIJA K4000  http://127.0.0.1:$port/"
Start-Process "http://127.0.0.1:$port/"
py -3 -m http.server $port --bind 127.0.0.1
