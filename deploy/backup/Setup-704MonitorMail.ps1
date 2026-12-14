param([string]$Sender, [switch]$UseExistingPiSender, [string]$PiHost, [string]$PiUser)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$privateRoot = Join-Path $env:LOCALAPPDATA '704-operations'
Protect-704Directory $privateRoot
$password = $null
if ($UseExistingPiSender) {
    if ($PiHost -notmatch '^100\.[0-9.]+$' -or $PiUser -notmatch '^[a-zA-Z0-9_-]+$') { throw 'MONITOR_PI_ADDRESS_REQUIRED' }
    $key = Join-Path $env:USERPROFILE '.ssh\704-operations-ed25519'
    $script = 'docker exec api704 node -e ''process.stdout.write(JSON.stringify({user:process.env.MAIL_GMAIL_USER||"",password:process.env.MAIL_GMAIL_APP_PASSWORD||""}))'''
    $remote = Invoke-704Process -File 'ssh.exe' -Arguments @('-i', $key, '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=8', ($PiUser + '@' + $PiHost), 'bash -s') -InputText ($script + "`n")
    if ($remote.ExitCode -ne 0) { throw 'MONITOR_MAIL_SSH_ACCESS_REQUIRED' }
    $value = $remote.Output | ConvertFrom-Json
    $Sender = $value.user; $password = $value.password
    if (-not $Sender -or -not $password) { throw 'MONITOR_EXISTING_GMAIL_NOT_CONFIGURED' }
} else {
    if (-not $Sender) { $Sender = Read-Host 'Gmail 寄件信箱' }
    $secure = Read-Host 'Gmail 應用程式密碼（不會顯示）' -AsSecureString
    $password = (New-Object Net.NetworkCredential('', $secure)).Password
}
if ($Sender -notmatch '^[a-zA-Z0-9._%+-]+@gmail\.com$' -or -not $password) { throw 'MONITOR_GMAIL_CONFIGURATION_INVALID' }
$work = Join-Path (Join-Path $privateRoot 'work') ([Guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($work)
try {
    $file = Join-Path $work 'mail.json'
    [IO.File]::WriteAllText($file, (@{ MONITOR_GMAIL_USER = $Sender; MONITOR_GMAIL_PASSWORD = $password } | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding($false)))
    & npx.cmd wrangler secret bulk $file --config (Join-Path $PSScriptRoot '..\monitor\wrangler.jsonc')
    if ($LASTEXITCODE -ne 0) { throw 'MONITOR_MAIL_SECRET_UPLOAD_FAILED' }
} finally { $password = $null; Remove-704WorkDirectory $work }
$bridgeFile = Join-Path $privateRoot 'operations-bridge.xml'
if (Test-Path -LiteralPath $bridgeFile) {
    $bridge = Read-704Secret $bridgeFile
    try {
        $result = Invoke-RestMethod -Method Post -Uri 'https://704-operations-monitor.easonlin2013927.workers.dev/admin/test-email' -Headers @{ Authorization = 'Bearer ' + $bridge } -ContentType 'application/json' -Body '{}' -TimeoutSec 25 -MaximumRedirection 0
        if ($result.accepted -eq $true) { Write-Output 'MONITOR_TEST_EMAIL_ACCEPTED' }
    } finally { $bridge = $null }
} else { Write-Output 'MONITOR_MAIL_CONFIGURED; send a test through the admin interface.' }
