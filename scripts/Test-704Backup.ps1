param([Parameter(Mandatory = $true)][string]$ResticExe)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$originalInputEncoding = [Console]::InputEncoding
[Console]::InputEncoding = New-Object Text.UTF8Encoding($true)
. (Join-Path $PSScriptRoot '..\deploy\backup\Common.ps1')
foreach ($file in Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot '..\deploy\backup') -Filter '*.ps1') {
    $parseTokens = $null; $parseErrors = $null
    [void][Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$parseTokens, [ref]$parseErrors)
    if ($parseErrors.Count) { throw 'BACKUP_POWERSHELL_SYNTAX_INVALID' }
}
$private = Join-Path $env:LOCALAPPDATA '704-operations'
Protect-704Directory $private
$work = Join-Path (Join-Path $private 'work') ('test-' + [Guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($work)
try {
    $writer = Join-Path $work 'binary writer.ps1'
    [IO.File]::WriteAllText($writer, '[byte[]]$bytes=0,10,13,128,255;[Console]::OpenStandardOutput().Write($bytes,0,$bytes.Length)')
    $binary = Join-Path $work 'binary.dat'
    $result = Invoke-704Process -File 'powershell.exe' -Arguments @('-NoProfile', '-File', $writer) -OutputFile $binary
    if ($result.ExitCode -ne 0 -or ([IO.File]::ReadAllBytes($binary) -join ',') -ne '0,10,13,128,255') { throw 'BACKUP_BINARY_STREAM_REGRESSION' }
    $argumentWriter = Join-Path $work 'arguments.ps1'
    [IO.File]::WriteAllText($argumentWriter, 'param([string]$First,[string]$Second);@{First=$First;Second=$Second}|ConvertTo-Json -Compress')
    $result = Invoke-704Process -File 'powershell.exe' -Arguments @('-NoProfile', '-File', $argumentWriter, 'value with spaces', 'quote"and\tail\')
    $arguments = $result.Output | ConvertFrom-Json
    if ($arguments.First -ne 'value with spaces' -or $arguments.Second -ne 'quote"and\tail\') { throw 'BACKUP_ARGUMENT_ROUNDTRIP_FAILED' }
    $secretFile = Join-Path $work 'test-secret.xml'
    Save-704Secret $secretFile 'fixture-only-password'
    if ((Read-704Secret $secretFile) -ne 'fixture-only-password') { throw 'BACKUP_DPAPI_REGRESSION' }
    $repository = Join-Path $work 'repository'
    $environment = @{ RESTIC_REPOSITORY = $repository; RESTIC_PASSWORD = 'fixture-only-password' }
    $init = Invoke-704Process -File $ResticExe -Arguments @('init', '--repository-version', '2') -Environment $environment
    if ($init.ExitCode -ne 0) { throw 'BACKUP_FIXTURE_INIT_FAILED' }
    $archive = Join-Path $work 'snapshot.tar'
    [IO.File]::WriteAllBytes($archive, ([Text.Encoding]::UTF8.GetBytes(('fixture data' * 20000))))
    $verified = Invoke-704ResticSnapshot -ResticExe $ResticExe -Repository $repository -Password 'fixture-only-password' -Archive $archive -RestoreRoot (Join-Path $work 'restore')
    if (-not $verified.ArchiveVerified -or $verified.SnapshotId -notmatch '^[a-f0-9]{64}$') { throw 'BACKUP_ENCRYPTED_RESTORE_FAILED' }
    $rejected = $false
    try { Remove-704WorkDirectory (Join-Path $env:WINDIR 'System32') } catch { $rejected = $true }
    if (-not $rejected) { throw 'BACKUP_UNSAFE_CLEANUP_ACCEPTED' }
    Write-Output 'BACKUP_WINDOWS_CRYPTO_RESTORE_OK'
} catch {
    # Synthetic fixtures only: report metadata needed to diagnose runner differences.
    $restorePath = Join-Path $work 'restore'
    if (Test-Path -LiteralPath $restorePath) {
        Get-ChildItem -LiteralPath $restorePath -Recurse -Force | Select-Object Name, Length, Attributes | Format-Table | Out-Host
        Get-ChildItem -LiteralPath $restorePath -Recurse -Force -File | Get-FileHash -Algorithm SHA256 | Select-Object Hash | Format-Table | Out-Host
        Get-FileHash -LiteralPath (Join-Path $work 'snapshot.tar') -Algorithm SHA256 | Select-Object Hash | Format-Table | Out-Host
    }
    throw
} finally { [Console]::InputEncoding = $originalInputEncoding; Remove-704WorkDirectory $work }
