# Stop only this project's server (3001) and reverse proxy (3002).
# The experiment 5 server on 3000 is deliberately left alone.

$ErrorActionPreference = 'Stop'

$ports = 3001, 3002
$stopped = @()

foreach ($port in $ports) {
  try {
    $connections = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction Stop
  } catch {
    continue
  }
  foreach ($conn in $connections) {
    $ownerPid = $conn.OwningProcess
    if ($stopped -contains $ownerPid) { continue }
    $proc = Get-Process -Id $ownerPid -ErrorAction SilentlyContinue
    if ($proc -and $proc.ProcessName -eq 'node') {
      Stop-Process -Id $ownerPid -Force -ErrorAction SilentlyContinue
      $stopped += $ownerPid
      Write-Host "[stop] PID $ownerPid (port $port)"
    }
  }
}

$logDir = Join-Path $PSScriptRoot 'logs'
foreach ($name in @('server.pid', 'proxy.pid')) {
  $file = Join-Path $logDir $name
  if (Test-Path $file) { Remove-Item $file -Force -ErrorAction SilentlyContinue }
}

if ($stopped.Count -eq 0) {
  Write-Host '[ok] Nothing was listening on 3001 or 3002.'
} else {
  Write-Host '[done] 不迟交 server and reverse proxy stopped. Experiment 5 on 3000 was not touched.'
}
