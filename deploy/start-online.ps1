# Start the 不迟交 production server (3001) and the shared reverse proxy (3002).
# The SakuraFrp tunnel (classhub_demo) forwards to 3002:
#   /buchi/*  -> 3001 (this project)
#   everything else -> 3000 (experiment 5, unchanged)
# Run from the project root: powershell -ExecutionPolicy Bypass -File deploy\start-online.ps1

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$serverDir = Join-Path $root 'server'
$deployDir = $PSScriptRoot
$logDir = Join-Path $deployDir 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$node = (Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $node) {
  Write-Host '[error] Node.js was not found in PATH.'
  exit 1
}

function Test-Health([string]$url) {
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 4
    return ($r.StatusCode -eq 200)
  } catch {
    return $false
  }
}

$serverHealth = 'http://127.0.0.1:3001/api/health'
$proxyHealth = 'http://127.0.0.1:3002/buchi/api/health'
$exp5Health = 'http://127.0.0.1:3000/api/health'

if (-not (Test-Health $serverHealth)) {
  Write-Host '[start] 不迟交 server on 127.0.0.1:3001 ...'
  $proc = Start-Process -FilePath $node -ArgumentList 'src/index.js' `
    -WorkingDirectory $serverDir `
    -RedirectStandardOutput (Join-Path $logDir 'server.out.log') `
    -RedirectStandardError (Join-Path $logDir 'server.err.log') `
    -WindowStyle Hidden -PassThru
  $proc.Id | Set-Content -Encoding ASCII (Join-Path $logDir 'server.pid')
} else {
  Write-Host '[ok] 不迟交 server already responds on 3001.'
}

if (-not (Test-Health $proxyHealth)) {
  Write-Host '[start] shared reverse proxy on 127.0.0.1:3002 ...'
  $proc = Start-Process -FilePath $node -ArgumentList 'proxy.mjs' `
    -WorkingDirectory $deployDir `
    -RedirectStandardOutput (Join-Path $logDir 'proxy.out.log') `
    -RedirectStandardError (Join-Path $logDir 'proxy.err.log') `
    -WindowStyle Hidden -PassThru
  $proc.Id | Set-Content -Encoding ASCII (Join-Path $logDir 'proxy.pid')
} else {
  Write-Host '[ok] reverse proxy already responds on 3002.'
}

for ($i = 0; $i -lt 20; $i++) {
  if ((Test-Health $serverHealth) -and (Test-Health $proxyHealth)) { break }
  Start-Sleep -Seconds 1
}

if (-not (Test-Health $proxyHealth)) {
  Write-Host '[error] local health check failed. See deploy\logs\server.err.log and proxy.err.log.'
  exit 1
}

if (-not (Test-Health $exp5Health)) {
  Write-Host '[warn] experiment 5 server on 3000 is not responding; /api and /web will return 502.'
}

if (-not (Get-Process -Name SakuraLauncher -ErrorAction SilentlyContinue)) {
  $launcher = 'C:\Program Files\SakuraFrpLauncher\SakuraLauncher.exe'
  if (Test-Path $launcher) {
    Write-Host '[start] SakuraLauncher (loads the classhub_demo tunnel) ...'
    Start-Process -FilePath $launcher -WindowStyle Minimized
    Start-Sleep -Seconds 12
  } else {
    Write-Host '[warn] SakuraLauncher was not found; start it manually to expose the public URL.'
  }
}

$publicHealth = 'https://api.u2550898.nyat.app:37974/buchi/api/health'
$publicOk = Test-Health $publicHealth

Write-Host ''
Write-Host '不迟交 is running.'
Write-Host '  Local (through the same proxy): http://127.0.0.1:3002/buchi/'
Write-Host '  Public:                        https://api.u2550898.nyat.app:37974/buchi/'
Write-Host '  Demo account:                  demo / demo1234'
Write-Host '  Experiment 5 (unchanged):      https://api.u2550898.nyat.app:37974/api/health'
if ($publicOk) {
  Write-Host '  Public health check:           OK'
} else {
  Write-Host '  Public health check:           FAILED (check SakuraLauncher / tunnel status)'
}
