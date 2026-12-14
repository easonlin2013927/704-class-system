param(
    [Parameter(Mandatory = $true)][string]$Repository,
    [Parameter(Mandatory = $true)][string]$HostAddress,
    [Parameter(Mandatory = $true)][string]$SshUser,
    [string]$SshKey = (Join-Path $env:USERPROFILE '.ssh\704-operations-ed25519'),
    [Parameter(Mandatory = $true)][string]$HeartbeatSecretFile,
    [Parameter(Mandatory = $true)][string]$ResticExe
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$privateRoot = Join-Path $env:LOCALAPPDATA '704-operations'
Protect-704Directory $privateRoot
$agentRoot = Join-Path $privateRoot 'agent'
[void][IO.Directory]::CreateDirectory($agentRoot)
foreach ($name in @('Common.ps1', 'Invoke-704Backup.ps1', 'export-verified.sh')) {
    $source = Join-Path $PSScriptRoot $name
    $target = Join-Path $agentRoot $name
    if ([IO.Path]::GetFullPath($source) -ne [IO.Path]::GetFullPath($target)) { Copy-Item -LiteralPath $source -Destination $target -Force }
}
if (-not (Test-Path -LiteralPath $SshKey) -or -not (Test-Path -LiteralPath $HeartbeatSecretFile) -or -not (Test-Path -LiteralPath $ResticExe)) { throw 'BACKUP_SETUP_REQUIRED_FILE_MISSING' }
$repositoryPath = [IO.Path]::GetFullPath($Repository)
$passwordFile = Join-Path $privateRoot 'restic-password.xml'
$recoveryFile = Join-Path $privateRoot 'backup-recovery-key.txt'
$repositoryExists = Test-Path -LiteralPath (Join-Path $repositoryPath 'config')
if ($repositoryExists -and -not (Test-Path -LiteralPath $passwordFile)) { throw 'BACKUP_REPOSITORY_PASSWORD_REQUIRED' }
if (-not (Test-Path -LiteralPath $passwordFile)) {
    $bytes = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    $password = [Convert]::ToBase64String($bytes)
    Save-704Secret $passwordFile $password
    [IO.File]::WriteAllText($recoveryFile, $password, (New-Object Text.UTF8Encoding($false)))
    $password = $null
}
if (-not $repositoryExists) {
    if ((Test-Path -LiteralPath $repositoryPath) -and @(Get-ChildItem -LiteralPath $repositoryPath -Force).Count) { throw 'BACKUP_REPOSITORY_NOT_EMPTY' }
    [void][IO.Directory]::CreateDirectory($repositoryPath)
    $password = Read-704Secret $passwordFile
    try { $result = Invoke-704Process -File $ResticExe -Arguments @('init', '--repository-version', '2') -Environment @{ RESTIC_REPOSITORY = $repositoryPath; RESTIC_PASSWORD = $password } } finally { $password = $null }
    if ($result.ExitCode -ne 0) { throw 'BACKUP_REPOSITORY_INIT_FAILED' }
}
$config = [ordered]@{ Host = $HostAddress; User = $SshUser; SshKey = [IO.Path]::GetFullPath($SshKey); Repository = $repositoryPath; ResticExe = [IO.Path]::GetFullPath($ResticExe); ResticSecretFile = $passwordFile; HeartbeatSecretFile = [IO.Path]::GetFullPath($HeartbeatSecretFile); HeartbeatUrl = 'https://704-operations-monitor.easonlin2013927.workers.dev/backup/heartbeat' }
$configPath = Join-Path $privateRoot 'backup-config.json'
$config | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding UTF8
[void](Invoke-704Heartbeat ([PSCustomObject]$config) @{ phase = 'configured'; jobId = [Guid]::NewGuid().ToString() })
$verify = Invoke-704Process -File 'powershell.exe' -Arguments @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $agentRoot 'Invoke-704Backup.ps1'), '-ConfigPath', $configPath)
if ($verify.ExitCode -ne 0) { throw 'BACKUP_INITIAL_VERIFICATION_FAILED' }
$actionArguments = '-NoProfile -ExecutionPolicy Bypass -File ' + (ConvertTo-704Argument (Join-Path $agentRoot 'Invoke-704Backup.ps1')) + ' -ConfigPath ' + (ConvertTo-704Argument $configPath)
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $actionArguments
$trigger = New-ScheduledTaskTrigger -Daily -At '02:30'
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 2)
$principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName '704-System-Verified-Backup' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Write-Output 'BACKUP_SCHEDULE_INSTALLED Daily 02:30 (current user must be signed in)'
Write-Output ('RECOVERY_KEY_FILE ' + $recoveryFile)
