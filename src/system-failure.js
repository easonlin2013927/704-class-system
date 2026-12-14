import {config} from './config.js?v=0.27.1';
import {bindErrorReport} from './error-report-client.js';
import {fetchApiResponse} from './api-response.js';
import {errorCard,errorPageStyle,systemErrors,systemError} from './system-errors.js';

export function initSystemFailureGuard({version='',probe=async()=>{
 const {response,data}=await fetchApiResponse(config.url.replace(/\/$/,'')+'/health',{credentials:'include',cache:'no-store'},{report:false});
 if(!response.ok||data.status!=='ok')throw systemError('SYS-API-005');
}}={}){
 // An early boot failure already provides a reload-only fallback.
 if(document.getElementById?.('system-error-screen'))return {show(){}};
 let screen=null,incident=null,previousFocus=null,checking=false;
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
   screen.addEventListener('cancel',event=>event.preventDefault());
   document.body.append(screen);document.body.classList.add('is-system-error');
   const app=document.querySelector('#app');if(app){app.inert=true;app.setAttribute('aria-hidden','true');}
  }
  screen.innerHTML=errorCard(error.supportCode,{requestId:error.requestId,version});
  bindErrorReport(screen);
  if(!screen.open)screen.showModal?.();
  screen.querySelector('#system-error-retry').addEventListener('click',retry);
  screen.querySelector('#system-error-retry').focus();
 };
 const retry=async()=>{
  if(checking)return;
  if(systemErrors[incident.supportCode].reload){location.reload();return;}
  checking=true;
  screen.querySelector('#system-error-retry').disabled=true;
  screen.querySelector('#system-error-retry-status').textContent='正在確認系統狀態…';
  try{
   await probe();
   screen.remove();screen=null;incident=null;
   document.body.classList.remove('is-system-error');
   const app=document.querySelector('#app');if(app){app.inert=document.body.classList.contains('is-offline');app.setAttribute('aria-hidden',String(app.inert));}
   if(previousFocus?.isConnected)previousFocus.focus();
   window.dispatchEvent(new Event('system-restored'));
  }catch(error){show(error.supportCode?error:systemError('SYS-NET-002'));}
  finally{checking=false;if(screen)screen.querySelector('#system-error-retry').disabled=false;}
 };
 window.addEventListener('system-failure',event=>show(event.detail));
 document.addEventListener('focusin',event=>{if(screen&&!document.body.classList.contains('is-offline')&&!screen.contains(event.target))screen.querySelector('#system-error-retry').focus();});
 window.__704SystemReady=true;
 return {show};
}
