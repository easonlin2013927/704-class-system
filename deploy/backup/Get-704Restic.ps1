param([string]$Destination = (Join-Path $env:LOCALAPPDATA '704-operations\tools'))
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$privateRoot = Join-Path $env:LOCALAPPDATA '704-operations'
Protect-704Directory $privateRoot
[void][IO.Directory]::CreateDirectory($Destination)
$exe = Join-Path $Destination 'restic.exe'
if (Test-Path -LiteralPath $exe) { Write-Output $exe; return }
if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -and $env:PROCESSOR_ARCHITEW6432 -ne 'AMD64') { throw 'BACKUP_TOOL_REQUIRES_WINDOWS_X64' }
$work = Join-Path (Join-Path $privateRoot 'work') ([Guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($work)
try {
    $zip = Join-Path $work 'restic.zip'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/restic/restic/releases/download/v0.20.0/restic_0.20.0_windows_amd64.zip' -OutFile $zip
    $expected = 'bba9061c3dce081701ab353ec8cb73a78be73b71a538aad560f2d1067602b7fe'
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'BACKUP_TOOL_CHECKSUM_MISMATCH' }
    Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $work 'unpacked')
    $files = @(Get-ChildItem -LiteralPath (Join-Path $work 'unpacked') -File -Recurse -Filter '*.exe')
    if ($files.Count -ne 1) { throw 'BACKUP_TOOL_ARCHIVE_INVALID' }
    Copy-Item -LiteralPath $files[0].FullName -Destination $exe
    Write-Output $exe
} finally { Remove-704WorkDirectory $work }
