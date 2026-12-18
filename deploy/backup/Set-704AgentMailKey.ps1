param([string]$InboxId='704-class-sys-notify@agentmail.to')
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
. "$PSScriptRoot/Common.ps1"
if($InboxId -notmatch '^[A-Za-z0-9._+-]+@agentmail\.to$'){throw 'Invalid AgentMail inbox address'}
$secure=Read-Host 'AgentMail API Key（輸入不會顯示，請勿貼進聊天）' -AsSecureString
$pointer=[IntPtr]::Zero
$plain=$null
try {
 $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
 $plain=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
 if([string]::IsNullOrWhiteSpace($plain) -or $plain -match '[\r\n]'){throw 'API Key 不可為空白或包含換行'}
 try {
  $inbox=Invoke-RestMethod -Method Get -Uri ('https://api.agentmail.to/v0/inboxes/'+[Uri]::EscapeDataString($InboxId)) -Headers @{Authorization='Bearer '+$plain} -TimeoutSec 20 -MaximumRedirection 0
 } catch {throw '無法確認信箱權限，請檢查 API Key、所屬組織與網路連線；金鑰未儲存。'}
 if($inbox.inbox_id -ne $InboxId){throw 'AgentMail 回傳的 Inbox ID 不符，金鑰未儲存。'}
 $directory=Join-Path $env:LOCALAPPDATA '704-operations'
 Protect-704Directory $directory
 [pscustomobject]@{InboxId=$InboxId;ApiKey=$secure} | Export-Clixml -LiteralPath (Join-Path $directory 'agentmail-sender.xml')
 Write-Output 'AGENTMAIL_KEY_READY：信箱已確認，金鑰已加密儲存在本機；尚未切換正式寄件服務。'
} finally {
 if($pointer -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)}
 $plain=$null;$secure=$null
}
