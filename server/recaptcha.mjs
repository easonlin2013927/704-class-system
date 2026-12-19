const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const unavailable=()=>fail(503,'人機驗證服務暫時無法使用，請稍後再試');
const hostnamePattern=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

export function createRecaptcha({siteKey=process.env.RECAPTCHA_SITE_KEY||'',secretKey=process.env.RECAPTCHA_SECRET_KEY||'',hostnames=process.env.RECAPTCHA_HOSTNAMES||'easonlin2013927.github.io',fetchImpl=globalThis.fetch}={}){
 const site=typeof siteKey==='string'?siteKey.trim():'';
 const secret=typeof secretKey==='string'?secretKey.trim():'';
 const allowed=typeof hostnames==='string'?hostnames.split(',').map(value=>value.trim().toLowerCase()):[];
 const validHosts=allowed.length>0&&allowed.every(value=>value.length<=253&&hostnamePattern.test(value));
 const invalid=typeof siteKey!=='string'||typeof secretKey!=='string'||Boolean(site)!==Boolean(secret)||!validHosts;
 const enabled=Boolean(site||secret)||invalid;
 return {
  config:()=>({enabled,siteKey:site}),
  async verify(captchaToken,signal){
   if(invalid)unavailable();
   if(!enabled)return;
   if(typeof captchaToken!=='string'||!captchaToken.trim()||captchaToken.length>8192)fail(400,'請先完成「我不是機器人」驗證');
   let result;
   try{
    const response=await fetchImpl('https://www.google.com/recaptcha/api/siteverify',{
     method:'POST',body:new URLSearchParams({secret,response:captchaToken}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000)
    });
    if(response.status!==200)unavailable();
    result=await response.json();
    if(!result||typeof result!=='object'||Array.isArray(result))unavailable();
   }catch{unavailable();}
   if(Array.isArray(result['error-codes'])&&result['error-codes'].some(code=>['missing-input-secret','invalid-input-secret','bad-request'].includes(code)))unavailable();
   if(result.success!==true||!allowed.includes(result.hostname))fail(400,'人機驗證失敗或已過期，請重新勾選「我不是機器人」');
  }
 };
}
