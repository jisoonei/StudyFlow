# Offsite backup: pull mysqldump files from ECS to this machine (different region).
# Usage: powershell -ExecutionPolicy Bypass -File deploy/ecs/fetch-backups.ps1 [-KeepDays 30]
# Note: kept ASCII-only so Windows PowerShell 5 can parse it without BOM issues.
param(
    [string]$Remote = "studyflow@47.83.154.10",
    [string]$KeyPath = "C:\Users\29828\.ssh\studyflow_ecs",
    [string]$Dest = "C:\projects_code\backups\studyflow",
    [int]$KeepDays = 30
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $Dest)) { New-Item -ItemType Directory -Force -Path $Dest | Out-Null }

Write-Host "[1/3] Pull backups to $Dest"
scp -i $KeyPath "${Remote}:~/studyflow/deploy/ecs/backups/*.sql.gz" $Dest
if ($LASTEXITCODE -ne 0) { throw "scp failed with exit code $LASTEXITCODE" }

Write-Host "[2/3] Verify latest file"
$latest = Get-ChildItem $Dest -Filter "studyflow-*.sql.gz" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $latest) { throw "No backup file found" }
if ($latest.Length -lt 1024) { throw "Backup file too small: $($latest.Name)" }
Write-Host ("      {0}  {1:N2} KB  {2}" -f $latest.Name, ($latest.Length / 1KB), $latest.LastWriteTime)

Write-Host "[3/3] Remove local backups older than $KeepDays days"
Get-ChildItem $Dest -Filter "studyflow-*.sql.gz" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
    Remove-Item -Verbose

$total = (Get-ChildItem $Dest -Filter "studyflow-*.sql.gz").Count
Write-Host "[ok] Offsite backup done, $total file(s) kept locally"
