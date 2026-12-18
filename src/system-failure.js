import {config} from './config.js?v=0.27.1';
import {bindErrorReport} from './error-report-client.js';
import {fetchApiResponse} from './api-response.js';
import {errorCard,errorPageStyle,systemErrors,systemError,errorWikiUrl} from './system-errors.js';

export function initSystemFailureGuard({version='',pause=ms=>new Promise(resolve=>setTimeout(resolve,ms)),probe=async()=>{
 const {response,data}=await fetchApiResponse(config.url.replace(/\/$/,'')+'/health',{credentials:'include',cache:'no-store'},{report:false,timeoutMs:8000});
 if(!response.ok||data.status!=='ok')throw systemError('SYS-API-005');
}}={}){
 // An early boot failure already provides a reload-only fallback.
 if(document.getElementById?.('system-error-screen'))return {show(){}};
 let screen=null,incident=null,previousFocus=null,checking=false,confirmation=null,successSequence=0,warning=null;
 const style=document.createElement('style');style.textContent=errorPageStyle;document.head.append(style);
 const show=error=>{
  if(!error?.supportCode||!Object.hasOwn(systemErrors,error.supportCode))return;
  // Keep the first incident stable for screenshots; background polls must not steal focus.
  if(screen&&!checking&&(!systemErrors[error.supportCode].reload||systemErrors[incident?.supportCode]?.reload))return;
  incident=error;
  if(!screen){
   previousFocus=document.activeElement;
   screen=document.createElement('dialog');screen.id='system-error-screen';screen.className='system-error-screen';
   screen.setAttribute('role','alertdialog');screen.setAttribute('aria-modal','true');screen.setAttribute('aria-labelledby','system-error-title');
   screen.addEventListener('cancel',event=>{event.preventDefault();if(incident?.localOnly)restore(true);});
   document.body.append(screen);document.body.classList.add('is-system-error');
   const app=document.querySelector('#app');if(app){app.inert=true;app.setAttribute('aria-hidden','true');}
  }
  screen.innerHTML=errorCard(error.supportCode,{requestId:error.requestId,version});
  if(error.localOnly){
   const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='返回系統';
   dismiss.addEventListener('click',()=>restore(true));screen.querySelector('.maintenance-card').append(dismiss);
  }
  bindErrorReport(screen);
  if(!screen.open)screen.showModal?.();
  screen.querySelector('#system-error-retry').addEventListener('click',retry);
  screen.querySelector('#system-error-retry').focus();
 };
 const restore=(force=false)=>{
   if(!screen||!force&&systemErrors[incident?.supportCode]?.reload)return;
   screen.remove();screen=null;incident=null;
   document.body.classList.remove('is-system-error');
   const app=document.querySelector('#app');if(app){app.inert=false;app.setAttribute('aria-hidden','false');}
   if(previousFocus?.isConnected)previousFocus.focus();
   window.dispatchEvent(new Event('system-restored'));
 };
 const warn=error=>{
  if(screen)return;
  if(!warning){warning=document.createElement('aside');warning.className='system-warning-notice';warning.setAttribute('role','status');document.body.append(warning);}
  warning.innerHTML='<span></span><a data-warning-help target="_blank" rel="noopener noreferrer">錯誤說明</a><button type="button" data-warning-details>查看詳情</button><button type="button" data-warning-close aria-label="關閉提示">關閉</button>';
  warning.querySelector('[data-warning-help]').href=errorWikiUrl(error.supportCode);
  warning.querySelector('span').textContent='部分畫面功能發生問題，可繼續操作。診斷代碼：'+error.supportCode;
  warning.querySelector('[data-warning-details]').addEventListener('click',()=>show(error));
  warning.querySelector('[data-warning-close]').addEventListener('click',()=>{warning.remove();warning=null;});
 };
 const observe=error=>{
  if(!error?.supportCode||!Object.hasOwn(systemErrors,error.supportCode))return Promise.resolve();
  if(error.localOnly){warn(error);return Promise.resolve();}
  if(systemErrors[error.supportCode].reload){show(error);return Promise.resolve();}
  if(confirmation)return confirmation;
  const sequence=successSequence;
  confirmation=(async()=>{
   for(let attempt=0;attempt<2;attempt++){
    if(document.visibilityState==='hidden')return;
    try{await probe();return;}catch{}
    if(sequence!==successSequence||document.visibilityState==='hidden')return;
    if(attempt===0)await pause(1500);
   }
   if(sequence===successSequence&&document.visibilityState!=='hidden')show(error);
  })().finally(()=>{confirmation=null;});
  return confirmation;
 };
 const retry=async()=>{
  if(checking)return;
  if(systemErrors[incident.supportCode].reload){location.reload();return;}
  checking=true;
  const sequence=successSequence;
  screen.querySelector('#system-error-retry').disabled=true;
  screen.querySelector('#system-error-retry-status').textContent='正在確認系統狀態…';
  try{
   await probe();
   restore();
  }catch(error){if(sequence===successSequence)show(error.supportCode?error:systemError('SYS-NET-002'));}
  finally{checking=false;if(screen)screen.querySelector('#system-error-retry').disabled=false;}
 };
 window.addEventListener('system-failure',event=>{void observe(event.detail);});
 window.addEventListener('system-reachable',()=>{successSequence++;restore();});
 document.addEventListener('focusin',event=>{if(screen&&!document.body.classList.contains('is-offline')&&!screen.contains(event.target))screen.querySelector('#system-error-retry').focus();});
 return {show,observe};
}
