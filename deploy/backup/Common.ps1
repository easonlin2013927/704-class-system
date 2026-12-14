Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function ConvertTo-704Argument([string]$Value) {
    if ($Value -notmatch '[\s"]') { return $Value }
    return '"' + (($Value -replace '(\\*)"', '$1$1\"') -replace '(\\+)$', '$1$1') + '"'
}

function Invoke-704Process {
    param([string]$File, [string[]]$Arguments, [string]$InputText, [string]$InputFile, [string]$OutputFile, [hashtable]$Environment = @{})
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $File
    $info.Arguments = ($Arguments | ForEach-Object { ConvertTo-704Argument $_ }) -join ' '
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $info.RedirectStandardInput = $true
    foreach ($entry in $Environment.GetEnumerator()) { $info.EnvironmentVariables[$entry.Key] = $entry.Value }
    $process = New-Object System.Diagnostics.Process
    $process.StartInfo = $info
    $stream = $null
    try {
        # .NET Framework inherits Console.InputEncoding for stdin. A BOM-enabled
        # CI console otherwise adds three bytes to binary archives on close.
        $inputEncoding = [Console]::InputEncoding
        try { [Console]::InputEncoding = New-Object Text.UTF8Encoding($false); [void]$process.Start() }
        finally { [Console]::InputEncoding = $inputEncoding }
        $errors = $process.StandardError.ReadToEndAsync()
        $textOutput = $null
        if (-not $OutputFile) { $textOutput = $process.StandardOutput.ReadToEndAsync() }
        if ($InputText) { $process.StandardInput.Write($InputText) }
        if ($InputFile) { $inputStream = [IO.File]::OpenRead($InputFile); try { $inputStream.CopyTo($process.StandardInput.BaseStream) } finally { $inputStream.Dispose() } }
        $process.StandardInput.Close()
        if ($OutputFile) {
            $stream = [IO.File]::Open($OutputFile, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
            $process.StandardOutput.BaseStream.CopyTo($stream)
            $stream.Dispose(); $stream = $null
            $output = ''
        } else { $output = $textOutput.GetAwaiter().GetResult() }
        $process.WaitForExit()
        $errorText = $errors.GetAwaiter().GetResult()
        return [PSCustomObject]@{ ExitCode = $process.ExitCode; Output = $output; ErrorText = $errorText }
    } finally { if ($stream) { $stream.Dispose() }; $process.Dispose() }
}

function Protect-704Directory([string]$Path) {
    [void][IO.Directory]::CreateDirectory($Path)
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    $inherit = [Security.AccessControl.InheritanceFlags]'ContainerInherit,ObjectInherit'
    $propagate = [Security.AccessControl.PropagationFlags]::None
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid, 'FullControl', $inherit, $propagate, 'Allow')))
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule('SYSTEM', 'FullControl', $inherit, $propagate, 'Allow')))
    # Apply only DACL changes; do not request audit/owner privileges.
    (New-Object IO.DirectoryInfo($Path)).SetAccessControl($acl)
}

function Remove-704WorkDirectory([string]$Path) {
    $allowed = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA '704-operations\work')).TrimEnd('\') + '\'
    $absolute = [IO.Path]::GetFullPath($Path)
    if (-not $absolute.StartsWith($allowed, [StringComparison]::OrdinalIgnoreCase)) { throw 'BACKUP_CLEANUP_PATH_REJECTED' }
    if (Test-Path -LiteralPath $absolute) {
        $item = Get-Item -LiteralPath $absolute -Force
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'BACKUP_CLEANUP_REPARSE_POINT_REJECTED' }
        $pending = New-Object 'Collections.Generic.Queue[string]'
        $pending.Enqueue($absolute)
        while ($pending.Count) {
            $directory = $pending.Dequeue()
            if ((Get-Item -LiteralPath $directory -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'BACKUP_CLEANUP_REPARSE_POINT_REJECTED' }
            # Restores may bring restrictive directory ACLs; normalize only this verified private tree.
            Protect-704Directory $directory
            foreach ($child in Get-ChildItem -LiteralPath $directory -Force) {
                if ($child.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'BACKUP_CLEANUP_REPARSE_POINT_REJECTED' }
                if ($child.PSIsContainer) { $pending.Enqueue($child.FullName) }
            }
        }
        Remove-Item -LiteralPath $absolute -Recurse -Force
    }
}

function Read-704Secret([string]$Path) {
    $value = Import-Clixml -LiteralPath $Path
    if ($value -isnot [Security.SecureString]) { throw 'BACKUP_SECRET_INVALID' }
    return (New-Object System.Net.NetworkCredential('', $value)).Password
}

function Save-704Secret([string]$Path, [string]$Value) {
    ConvertTo-SecureString -String $Value -AsPlainText -Force | Export-Clixml -LiteralPath $Path
}

function Invoke-704Heartbeat([object]$Config, [hashtable]$Data) {
    if ($Config.HeartbeatUrl -ne 'https://704-operations-monitor.easonlin2013927.workers.dev/backup/heartbeat') { throw 'BACKUP_HEARTBEAT_URL_REJECTED' }
    $token = Read-704Secret $Config.HeartbeatSecretFile
    try {
        return Invoke-RestMethod -Method Post -Uri $Config.HeartbeatUrl -Headers @{ Authorization = 'Bearer ' + $token } -ContentType 'application/json' -Body ($Data | ConvertTo-Json -Compress) -TimeoutSec 20 -MaximumRedirection 0
    } finally { $token = $null }
}

function Invoke-704ResticSnapshot {
    param([string]$ResticExe, [string]$Repository, [string]$Password, [string]$Archive, [string]$RestoreRoot)
    $environment = @{ RESTIC_REPOSITORY = $Repository; RESTIC_PASSWORD = $Password; RESTIC_CACHE_DIR = (Join-Path $env:LOCALAPPDATA '704-operations\restic-cache') }
    $before = (Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash
    $result = Invoke-704Process -File $ResticExe -Arguments @('backup', '--json', '--tag', '704-class-system', '--stdin', '--stdin-filename', 'snapshot.tar') -InputFile $Archive -Environment $environment
    if ($result.ExitCode -ne 0) { throw 'BACKUP_STORAGE_FAILED' }
    $summary = @($result.Output -split "`n" | Where-Object { $_.Trim() } | ForEach-Object { $_ | ConvertFrom-Json } | Where-Object { $_.message_type -eq 'summary' })
    if ($summary.Count -ne 1 -or $summary[0].snapshot_id -notmatch '^[a-f0-9]{64}$') { throw 'BACKUP_STORAGE_FAILED' }
    $snapshot = $summary[0].snapshot_id
    $check = Invoke-704Process -File $ResticExe -Arguments @('check', '--read-data') -Environment $environment
    if ($check.ExitCode -ne 0) { throw 'BACKUP_RESTORE_FAILED' }
    $restore = Invoke-704Process -File $ResticExe -Arguments @('restore', $snapshot, '--target', $RestoreRoot) -Environment $environment
    if ($restore.ExitCode -ne 0) { throw 'BACKUP_RESTORE_FAILED' }
    $files = @(Get-ChildItem -LiteralPath $RestoreRoot -Recurse -File -Force -Filter 'snapshot.tar')
    if ($files.Count -ne 1 -or (Get-FileHash -LiteralPath $files[0].FullName -Algorithm SHA256).Hash -ne $before) { throw 'BACKUP_RESTORE_FAILED' }
    return [PSCustomObject]@{ SnapshotId = $snapshot; ArchiveSha256 = $before; ArchiveVerified = $true }
}
