function safeResponse(value,env){
 let text=String(value||'').slice(0,8000);
 for(const [name,secret] of Object.entries(env))if(/PASSWORD|SECRET|TOKEN|API_KEY|SMTP_KEY|APP_PASSWORD/i.test(name)&&typeof secret==='string'&&secret.length>=4)text=text.split(secret).join('[redacted]');
 return text.replace(/https?:\/\/\S+/gi,'[link]').replace(/[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+/g,'[email]')
 .replace(/\b(?:password|passwd|token|api[_ -]?key|secret|authorization)\s*[:=]\s*[^\s;,]+/gi,'[redacted]')
 .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,'[ip]')
 .replace(/[A-Za-z0-9_+\/-]{24,}={0,2}/g,'[redacted]').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,1000);
}
export function mailFailure(error,now=new Date(),env=process.env){
 const code=/^[A-Z][A-Z0-9_]{0,39}$/.test(error?.code||'')?error.code:'ESEND';
 const smtp=/^[245]\d{2}$/.test(String(error?.responseCode||''))?Number(error.responseCode):null;
 const enhanced=String(error?.response||'').match(/\b([245]\.\d{1,3}\.\d{1,3})\b/)?.[1]||'';
 const raw=String(error?.response||'');
 const hint=/recipient.{0,60}(?:limit|quota)|(?:limit|quota).{0,40}recipient/i.test(raw)?'recipient_limit':/daily.{0,40}(?:limit|quota)|sending limit exceeded/i.test(raw)?'daily_limit':'';
 const command=String(error?.command||'').match(/^[A-Z]+/)?.[0]||'';
 const response=command==='AUTH'||code==='EAUTH'?'':safeResponse(raw,env);
 return JSON.stringify({code,smtp,enhanced,hint,command:['AUTH','CONN','EHLO','HELO','MAIL','RCPT','DATA','STARTTLS'].includes(command)?command:'',at:new Date(now).toISOString(),...(response?{response}:{})});
}

export function mailRetry(reason,attempts){
 const diag=JSON.parse(reason);
 if(Number(attempts)>=3||(diag.smtp>=500&&!['daily_limit','recipient_limit'].includes(diag.hint)))return {status:'failed',delay:'5 minutes'};
 return {status:'pending',delay:diag.hint==='daily_limit'?'24 hours':diag.hint==='recipient_limit'?'1 hour':'5 minutes'};
}
