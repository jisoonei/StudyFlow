# Wrapper used by Windows Task Scheduler: pull offsite backups and log the result.
# ASCII-only on purpose so Windows PowerShell 5 parses it without BOM issues.
$ErrorActionPreference = "Stop"
$root = "C:\projects_code\backups\studyflow"
$log = Join-Path $root "pull.log"
if (-not (Test-Path $root)) { New-Item -ItemType Directory -Force -Path $root | Out-Null }

"=== $(Get-Date -Format 's') start ===" | Add-Content $log
try {
    & (Join-Path $PSScriptRoot "fetch-backups.ps1") *>> $log
    if ($LASTEXITCODE -ne 0) { throw "fetch-backups.ps1 exit code $LASTEXITCODE" }
    "=== $(Get-Date -Format 's') ok ===" | Add-Content $log
    exit 0
}
catch {
    "=== $(Get-Date -Format 's') FAILED: $($_.Exception.Message) ===" | Add-Content $log
    exit 1
}
