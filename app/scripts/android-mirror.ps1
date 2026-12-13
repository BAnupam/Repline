# Sync app/ to the short-path build mirror (Windows path limit, plan.md B1).
# Excludes only the app's OWN generated android/ios folders: local modules keep their android/ code.
#   powershell -File scripts/android-mirror.ps1 [-Mirror D:\rl\app]
param([string]$Mirror = 'D:\rl\app')
$app = Split-Path -Parent $PSScriptRoot
robocopy $app $Mirror /MIR /XD (Join-Path $app 'node_modules') (Join-Path $app 'android') (Join-Path $app 'ios') (Join-Path $app '.expo') (Join-Path $Mirror 'node_modules') (Join-Path $Mirror 'android') (Join-Path $Mirror 'ios') /NFL /NDL /NJH /NJS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE)" }
$kt = Join-Path $Mirror 'modules\repline-health\android\src\main\java\dev\repline\health\ReplineHealthModule.kt'
if (-not (Test-Path $kt)) { throw "Mirror is missing the Health Connect module: $kt" }
Write-Output "Mirror synced: $Mirror"
