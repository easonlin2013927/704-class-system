import {motionEnter} from './ui-motion.js';
import {withLoginSpan} from './login-performance.js';

let loading,sequence=0;

function loadRecaptcha(){
 if(window.grecaptcha?.render)return Promise.resolve(window.grecaptcha);
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{
  const callback='recaptcha704Ready'+(++sequence),script=document.createElement('script');
  const finish=error=>{clearTimeout(timer);delete window[callback];script.onerror=null;if(error){script.remove();reject(error);}else resolve(window.grecaptcha);};
  const timer=setTimeout(()=>finish(new Error('無法載入 Google 驗證，請檢查網路後重試。')),12000);
  window[callback]=()=>finish(window.grecaptcha?.render?null:new Error('無法載入 Google 驗證，請重試。'));
  script.src='https://www.google.com/recaptcha/api.js?render=explicit&hl=zh-TW&onload='+callback;
  script.async=true;script.defer=true;
  script.onerror=()=>finish(new Error('無法載入 Google 驗證，請檢查網路或阻擋設定後重試。'));
  document.head.append(script);
 }).catch(error=>{loading=null;throw error;});
 return loading;
}

export function preloadLoginCaptcha(config){
 if(config?.recaptcha?.enabled===true&&config.recaptcha.siteKey)return loadRecaptcha();
 return Promise.resolve();
}

export function mountLoginCaptcha(host,loadConfig){
 let disposed=false,ready=false,enabled=false,token='',widgetId=null,sdk,statusMotion,tokenAt=0;
 const waiters=new Set();
 const finishWaiters=(error,value)=>{for(const waiter of waiters){clearTimeout(waiter.timer);error?waiter.reject(error):waiter.resolve(value);}waiters.clear();};
 host.setAttribute('role','group');
 host.innerHTML='<div class="login-captcha-heading"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-8 3v6c0 4 8 9 8 9s8-5 8-9V6Z"/></svg><span data-captcha-heading>登入驗證</span></div><div class="login-captcha-widget" data-captcha-widget></div><div class="login-captcha-feedback"><svg class="login-captcha-status-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="captcha-state-ring" cx="10" cy="10" r="7"/><circle class="captcha-state-arc" cx="10" cy="10" r="7"/><circle class="captcha-state-dot" cx="10" cy="10" r="1"/><path class="captcha-state-check" d="m6.5 10 2.5 2.5 4.5-5"/><path class="captcha-state-cross" d="m7.5 7.5 5 5m0-5-5 5"/><path class="captcha-state-alert" d="M10 6.5v4M10 14h.01"/></svg><p class="helper" role="status" data-captcha-status></p></div><button type="button" class="secondary-button" data-captcha-retry hidden>重試驗證</button>';
 const widget=host.querySelector('[data-captcha-widget]'),status=host.querySelector('[data-captcha-status]'),retry=host.querySelector('[data-captcha-retry]');
 const connected=()=>!disposed&&host.isConnected;
 const setStatus=(state,message)=>{host.dataset.captchaState=state;if(status.textContent!==message){status.textContent=message;statusMotion=motionEnter(status);}};
 const reset=()=>{token='';if(widgetId!==null&&connected()){sdk.reset(widgetId);setStatus('ready','請重新完成「我不是機器人」驗證。');}};
 const start=async()=>{
  ready=false;retry.hidden=true;setStatus('loading','正在載入 Google 驗證…');
  try{
   const config=await loadConfig();
   if(!connected())return;
   enabled=config?.recaptcha?.enabled===true;
   host.hidden=!enabled;
   if(!enabled){ready=true;return;}
   if(!config.recaptcha.siteKey)throw new Error('驗證服務尚未設定完成，請聯絡管理員。');
   host.dataset.captchaSize=widget.clientWidth<304?'compact':'normal';
   sdk=await withLoginSpan('captcha-sdk',loadRecaptcha);if(!connected())return;
   const size=widget.clientWidth<304?'compact':'normal';host.dataset.captchaSize=size;
   widgetId=sdk.render(widget,{
    sitekey:config.recaptcha.siteKey,theme:'dark',size,
    callback:value=>{if(connected()){token=value;tokenAt=Date.now();finishWaiters(null,value);setStatus('verified','驗證完成，可以登入。');retry.hidden=true;}},
    'expired-callback':()=>{if(connected()){token='';setStatus('expired','驗證已過期，請重新勾選。');}},
    'error-callback':()=>{if(connected()){token='';setStatus('error','無法連接 Google 驗證，請重試。');retry.hidden=false;}},
   });
   ready=true;setStatus('ready','登入前請先完成「我不是機器人」驗證。');
  }catch(error){if(connected()){host.hidden=false;setStatus('error',error.message||'無法載入驗證服務，請重試。');retry.hidden=false;}}
 };
 retry.onclick=()=>{if(widgetId===null)start();else{reset();retry.hidden=true;}};
 start();
 return {
  getToken(){
   if(!connected()||!ready)throw new Error('驗證服務尚未就緒，請稍候或按「重試驗證」。');
   if(!enabled)return '';
   if(!token||Date.now()-tokenAt>100000){token='';host.focus();throw new Error('請先完成「我不是機器人」驗證。');}
   return token;
  },
  reset,
  waitForToken(){
   try{return Promise.resolve(this.getToken());}catch{}
   if(!connected())return Promise.reject(Error('登入已取消'));
   reset();host.focus();
   return withLoginSpan('captcha-challenge',()=>new Promise((resolve,reject)=>{const waiter={resolve,reject};waiter.timer=setTimeout(()=>{waiters.delete(waiter);reject(Error('驗證等待逾時，請重新登入'));},90000);waiters.add(waiter);}));
  },
  dispose(){reset();disposed=true;finishWaiters(Error('登入已取消'));statusMotion?.cancel();retry.onclick=null;},
 };
}
