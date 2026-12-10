# 异地备份：把 ECS 上的 mysqldump 备份拉到本机（与阿里云香港不同地域）
# 用法：powershell -File deploy/ecs/fetch-backups.ps1 [-KeepDays 30]
param(
    [string]$Host_ = "studyflow@47.83.154.10",
    [string]$KeyPath = "C:\Users\29828\.ssh\studyflow_ecs",
    [string]$Dest = "C:\projects_code\backups\studyflow",
    [int]$KeepDays = 30
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $Dest)) { New-Item -ItemType Directory -Force -Path $Dest | Out-Null }

Write-Host "[1/3] 拉取远端备份到 $Dest"
scp -i $KeyPath "${Host_}:~/studyflow/deploy/ecs/backups/*.sql.gz" $Dest
if ($LASTEXITCODE -ne 0) { throw "scp 失败（退出码 $LASTEXITCODE）" }

Write-Host "[2/3] 校验最新文件可解压"
$latest = Get-ChildItem $Dest -Filter "studyflow-*.sql.gz" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $latest) { throw "未找到任何备份文件" }
if ($latest.Length -lt 1024) { throw "备份文件过小：$($latest.Name)" }
Write-Host ("      {0}  {1:N2} KB  {2}" -f $latest.Name, ($latest.Length / 1KB), $latest.LastWriteTime)

Write-Host "[3/3] 清理本机超过 $KeepDays 天的旧备份"
Get-ChildItem $Dest -Filter "studyflow-*.sql.gz" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
    Remove-Item -Verbose

Write-Host ("[ok] 异地备份完成，当前本机共 {0} 份" -f (Get-ChildItem $Dest -Filter "studyflow-*.sql.gz").Count)
