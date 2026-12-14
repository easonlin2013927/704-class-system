param([Parameter(Mandatory = $true)][string]$ConfigPath)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$config = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
if ($config.Host -notmatch '^100\.[0-9.]+$' -or $config.User -notmatch '^[a-zA-Z0-9_-]+$') { throw 'BACKUP_SSH_TARGET_REJECTED' }
$privateRoot = Join-Path $env:LOCALAPPDATA '704-operations'
$workRoot = Join-Path $privateRoot 'work'
Protect-704Directory $privateRoot
[void][IO.Directory]::CreateDirectory($workRoot)
$jobId = [Guid]::NewGuid().ToString()
$work = Join-Path $workRoot $jobId
$mutex = New-Object Threading.Mutex($false, ('Local\704-backup-' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value))
$locked = $false
$failureCode = 'BACKUP_SETUP_FAILED'
$backupVerified = $false
try {
    $locked = $mutex.WaitOne(0)
    if (-not $locked) { Write-Output 'BACKUP_ALREADY_RUNNING'; return }
    [void][IO.Directory]::CreateDirectory($work)
    try { [void](Invoke-704Heartbeat $config @{ phase = 'start'; jobId = $jobId }) } catch { Write-Warning 'BACKUP_MONITOR_START_UNAVAILABLE' }
    $archive = Join-Path $work 'snapshot.tar'
    $script = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'export-verified.sh')).Replace("`r`n", "`n")
    $failureCode = 'BACKUP_EXPORT_FAILED'
    $result = Invoke-704Process -File 'ssh.exe' -Arguments @('-i', $config.SshKey, '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3', ($config.User + '@' + $config.Host), 'bash -s') -InputText $script -OutputFile $archive
    if ($result.ExitCode -ne 0) {
        [IO.File]::WriteAllText((Join-Path $privateRoot ('export-' + $jobId + '.log')), $result.ErrorText)
        throw 'BACKUP_EXPORT_FAILED'
    }
    $manifest = Invoke-704Process -File 'tar.exe' -Arguments @('-xOf', $archive, 'verification.json')
    if ($manifest.ExitCode -ne 0) { throw 'BACKUP_TRANSFER_FAILED' }
    $verified = $manifest.Output | ConvertFrom-Json
    if ($verified.format -ne '704-verified-offsite-backup' -or $verified.databaseVerified -ne $true -or $verified.archiveVerified -ne $true) { throw 'BACKUP_RESTORE_FAILED' }
    $failureCode = 'BACKUP_STORAGE_FAILED'
    $password = Read-704Secret $config.ResticSecretFile
    try { $snapshot = Invoke-704ResticSnapshot -ResticExe $config.ResticExe -Repository $config.Repository -Password $password -Archive $archive -RestoreRoot (Join-Path $work 'restored') } finally { $password = $null }
    $backupVerified = $true
    $summary = @{ phase = 'verified'; jobId = $jobId; snapshotId = $snapshot.SnapshotId; databaseVerified = $true; archiveVerified = $true }
    $summary | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $privateRoot 'last-verified.json') -Encoding UTF8
    try { [void](Invoke-704Heartbeat $config $summary) } catch { Write-Warning 'BACKUP_VERIFIED_MONITOR_ACK_PENDING' }
    Write-Output ('BACKUP_VERIFIED ' + $snapshot.SnapshotId)
} catch {
    if ($_.Exception.Message -match '^BACKUP_(EXPORT|TRANSFER|STORAGE|RESTORE|SETUP)_FAILED$') { $failureCode = $_.Exception.Message }
    if (-not $backupVerified) { try { [void](Invoke-704Heartbeat $config @{ phase = 'failed'; jobId = $jobId; errorCode = $failureCode }) } catch {} }
    Write-Error $failureCode
    exit 1
} finally {
    if ($locked) { try { Remove-704WorkDirectory $work } finally { $mutex.ReleaseMutex() } }
    $mutex.Dispose()
}
