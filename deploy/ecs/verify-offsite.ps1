# Run on the Windows backup machine. No task execution, retention or configuration changes.
[CmdletBinding()]
param(
    [string]$KeyPath = "$HOME\.ssh\studyflow_ecs",
    [string]$BackupDir = 'C:\projects_code\backups\studyflow'
)
$ErrorActionPreference = 'Stop'
$remote = 'studyflow@47.83.154.10'
$opts = @('-i',$KeyPath,'-o','IdentitiesOnly=yes','-o','ControlPath=none',
          '-o','PreferredAuthentications=publickey','-o','StrictHostKeyChecking=yes',
          '-o','ConnectTimeout=15','-o','ClearAllForwardings=yes')
$expected = '32e1dd847e688321e7c9d8855ed926e64b0ad3e039359945e72054219bd03909'
$scriptFile = Join-Path $PSScriptRoot 'harden.sh'
if ((Get-FileHash -LiteralPath $scriptFile -Algorithm SHA256).Hash -ne $expected) {
    throw 'Unexpected harden.sh bytes. Use git archive to preserve LF.'
}
if (-not (Test-Path -LiteralPath $KeyPath -PathType Leaf)) { throw 'SSH key unavailable' }

# Allocate separate temporary paths. Only the verified root-owned copy runs with sudo.
$tag = [guid]::NewGuid().ToString('N')
$upload = ".sf-check-$tag"
& scp @opts $scriptFile "${remote}:$upload"
if ($LASTEXITCODE -ne 0) { throw 'Upload failed' }
$check = @'
set -eu
trap 'rm -f -- __FILE__' EXIT
sudo -v
tmp=$(sudo -n mktemp /root/sf-check.XXXXXXXX)
trap 'rm -f -- __FILE__; sudo -n rm -f -- "$tmp"' EXIT
sudo -n install -o root -g root -m 700 __FILE__ "$tmp"
printf '__SHA__  %s\n' "$tmp" | sudo -n sha256sum --status -c -
sudo -n bash "$tmp" check "$SSH_CONNECTION"
'@
# Windows PowerShell 5.1 strips embedded double quotes from native command arguments.
# Only the generated temporary filename and pinned digest are substituted.
$check = $check.Replace('__FILE__',$upload).Replace('__SHA__',$expected).Replace("`r",'')
function Invoke-RemoteBash([string]$Code, [string]$Tty) {
    # Quote for the login shell, then account for legacy Windows argument parsing.
    $q = [string][char]39
    $quoted = $q + $Code.Replace($q, ($q + '\' + $q + $q)) + $q
    if ($PSVersionTable.PSVersion.Major -lt 6 -or ($IsWindows -and
        ($PSVersionTable.PSVersion -lt [version]'7.3' -or $PSNativeCommandArgumentPassing -eq 'Legacy'))) {
        $quoted = $quoted.Replace('"', '\"')
    }
    & ssh @opts $Tty $remote ("bash -c " + $quoted)
}
Write-Host 'Enter sudo password only at the remote prompt. Keep raw output private.'
Invoke-RemoteBash $check '-tt'
if ($LASTEXITCODE -ne 0) { throw 'ECS check failed. Stop here. Do not apply.' }
Write-Host 'ECS CHECK PASS'

$task = Get-ScheduledTask -TaskName 'StudyFlow-DailyBackup' -TaskPath '\'
$info = $task | Get-ScheduledTaskInfo
$age = (Get-Date) - $info.LastRunTime
if ($task.State -ne 'Ready' -or $info.LastTaskResult -ne 0 -or $age.TotalHours -lt 0 -or $age.TotalHours -gt 36) {
    throw 'TASK NOT VERIFIED: check status, last run and result locally.'
}
Write-Host 'TASK PASS'
# Re-read latest metadata over a fresh unprivileged connection. No database data leaves ECS.
$probe = @'
set -euo pipefail
cd ~/studyflow/deploy/ecs/backups
latest=$(find . -maxdepth 1 -type f -name 'studyflow-*.sql.gz' -printf '%T@ %f\n' | sort -rn | sed -n '1s/^[^ ]* //p')
[[ $latest =~ ^studyflow-[0-9]{8}-[0-9]{6}\.sql\.gz$ ]]
find "$latest" -mmin -2160 -print | grep -q .
gzip -t -- "$latest"
sha256sum -- "$latest"
'@
$record = @(Invoke-RemoteBash ($probe.Replace("`r",'')) '-T')
if ($LASTEXITCODE -ne 0 -or $record.Count -ne 1 -or
    $record[0] -cnotmatch '^([0-9a-f]{64})  (studyflow-[0-9]{8}-[0-9]{6}\.sql\.gz)$') {
    throw 'Unable to verify latest ECS backup metadata.'
}
$hash = $Matches[1]
$local = Join-Path $BackupDir $Matches[2]
if (-not (Test-Path -LiteralPath $local -PathType Leaf)) {
    throw 'COPY MISSING: compare backup time and last task time before retrying.'
}
if ((Get-FileHash -LiteralPath $local -Algorithm SHA256).Hash -ne $hash) {
    throw 'HASH MISMATCH: preserve both copies for investigation.'
}
Write-Host 'OFFSITE SHA256 PASS'
