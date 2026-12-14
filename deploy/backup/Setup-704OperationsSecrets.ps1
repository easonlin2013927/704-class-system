param([Parameter(Mandatory = $true)][string]$Recipient)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($Recipient -notmatch '^[a-zA-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$') { throw 'OPERATIONS_RECIPIENT_INVALID' }
. (Join-Path $PSScriptRoot 'Common.ps1')
$privateRoot = Join-Path $env:LOCALAPPDATA '704-operations'
Protect-704Directory $privateRoot
function Get-OrCreate704Key([string]$File) {
    if (Test-Path -LiteralPath $File) { return Read-704Secret $File }
    $bytes = New-Object byte[] 32; $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    $value = [Convert]::ToBase64String($bytes); Save-704Secret $File $value; return $value
}
$bridge = Get-OrCreate704Key (Join-Path $privateRoot 'operations-bridge.xml')
$heartbeat = Get-OrCreate704Key (Join-Path $privateRoot 'heartbeat-token.xml')
$work = Join-Path (Join-Path $privateRoot 'work') ([Guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($work)
try {
    $monitorFile = Join-Path $work 'monitor.json'
    $apiFile = Join-Path $work 'api.json'
    [IO.File]::WriteAllText($monitorFile, (@{ OPERATIONS_BRIDGE_TOKEN = $bridge; BACKUP_HEARTBEAT_TOKEN = $heartbeat; MONITOR_EMAIL_TO = $Recipient } | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding($false)))
    [IO.File]::WriteAllText($apiFile, (@{ OPERATIONS_BRIDGE_TOKEN = $bridge } | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding($false)))
    & npx.cmd wrangler secret bulk $monitorFile --config (Join-Path $PSScriptRoot '..\monitor\wrangler.jsonc')
    if ($LASTEXITCODE -ne 0) { throw 'OPERATIONS_MONITOR_SECRET_SETUP_FAILED' }
    & npx.cmd wrangler secret bulk $apiFile --config (Join-Path $PSScriptRoot '..\worker\wrangler.jsonc')
    if ($LASTEXITCODE -ne 0) { throw 'OPERATIONS_API_SECRET_SETUP_FAILED' }
    Write-Output 'OPERATIONS_PRIVATE_BRIDGE_CONFIGURED'
} finally { $bridge = $null; $heartbeat = $null; Remove-704WorkDirectory $work }
