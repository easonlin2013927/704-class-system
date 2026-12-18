param([string]$SenderAddress,[string]$SmtpLogin)
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
. "$PSScriptRoot/Common.ps1"
if (-not $SenderAddress) { $SenderAddress=Read-Host 'Brevo verified sender email address (From)' }
if (-not $SmtpLogin) { $SmtpLogin=Read-Host 'Brevo SMTP Login (copy the Login field, not the server address)' }
foreach ($address in @($SenderAddress,$SmtpLogin)) {
 if ($address -notmatch '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$') { throw 'BREVO_EMAIL_FORMAT_INVALID' }
}
if ($SenderAddress -match '@smtp-brevo\.com$') { throw 'BREVO_FROM_MUST_BE_A_VERIFIED_SENDER_NOT_THE_SMTP_LOGIN' }
$secure=Read-Host 'Brevo SMTP key (hidden; do not enter an API key or share it in chat)' -AsSecureString
$pointer=[IntPtr]::Zero
$plain=$null
try {
 $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
 $plain=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
 if ([string]::IsNullOrWhiteSpace($plain) -or $plain -match '\s') { throw 'BREVO_SMTP_KEY_INVALID' }
 $node=@'
const fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module');
const c=JSON.parse(fs.readFileSync(0,'utf8'));
const nodemailer=createRequire(path.resolve(c.packageFile))('nodemailer');
const transport=nodemailer.createTransport({host:'smtp-relay.brevo.com',port:465,secure:true,auth:{user:c.login,pass:c.key},connectionTimeout:10000,socketTimeout:15000});
transport.verify().then(()=>process.stdout.write('BREVO_SMTP_AUTH_OK')).catch(e=>{process.stdout.write('BREVO_SMTP_AUTH_FAILED '+(/^[A-Z0-9_]+$/.test(e.code||'')?e.code:'UNKNOWN'));process.exitCode=1;}).finally(()=>transport.close());
'@
 $packageFile=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../server/package.json'))
 $inputData=@{packageFile=$packageFile;login=$SmtpLogin;key=$plain}|ConvertTo-Json -Compress
 $result=Invoke-704Process -File 'node.exe' -Arguments @('-e',$node) -InputText $inputData
 if ($result.ExitCode -ne 0 -or $result.Output -ne 'BREVO_SMTP_AUTH_OK') { throw 'BREVO_SMTP_AUTH_FAILED_CHECK_LOGIN_SMTP_KEY_AND_NETWORK' }
 $directory=Join-Path $env:LOCALAPPDATA '704-operations'
 Protect-704Directory $directory
 [pscustomobject]@{SenderAddress=$SenderAddress;SmtpLogin=$SmtpLogin;SmtpKey=$secure}|Export-Clixml -LiteralPath (Join-Path $directory 'brevo-sender.xml')
 Write-Output 'BREVO_SMTP_READY: encrypted credentials saved locally; authentication verified; no email sent; production NOT switched.'
 Write-Output 'Sender verification and transactional account activation must also be completed in Brevo.'
} finally {
 if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
 $plain=$null;$secure=$null;$inputData=$null;$result=$null
}
