import {errorCard,errorPageStyle,systemError} from './system-errors.js';
import {bindErrorReport} from './error-report-client.js';
function show(code){
 if(!document.body){document.addEventListener('DOMContentLoaded',()=>show(code),{once:true});return;}
 if(window.__704SystemReady){window.dispatchEvent(new CustomEvent('system-failure',{detail:Object.assign(systemError(code),{localOnly:true})}));return;}
 if(document.getElementById('system-error-screen'))return;
 const style=document.createElement('style');style.textContent=errorPageStyle;document.head.append(style);
 const screen=document.createElement('section');screen.id='system-error-screen';screen.className='system-error-screen';screen.setAttribute('role','alert');
 screen.innerHTML=errorCard(code,{version:typeof __APP_VERSION__==='undefined'?'dev':__APP_VERSION__});document.body.append(screen);
 bindErrorReport(screen);
 screen.querySelector('#system-error-retry').onclick=()=>location.reload();
 screen.querySelector('#system-error-retry').focus();
}
window.addEventListener('error',event=>{
 const target=event.target;
 if(target?.tagName==='SCRIPT'||target?.tagName==='LINK'){
  const url=new URL(target.src||target.href,document.baseURI);
  // Provider widgets handle their own recoverable errors.
  if(url.origin===location.origin&&(target.tagName==='SCRIPT'||target.rel==='stylesheet'))show(target.tagName==='SCRIPT'?'SYS-WEB-004':'SYS-WEB-005');
 }else if(event.error&&(!event.filename||new URL(event.filename,document.baseURI).origin===location.origin))show('SYS-WEB-007');
},true);
window.addEventListener('unhandledrejection',event=>{
 if(event.reason?.name==='AbortError'||event.reason?.code==='USER_CANCELLED')return;
 if(event.reason?.supportCode){
  if(!window.__704SystemReady)show(event.reason.supportCode);
  return;
 }
 show('SYS-WEB-006');
});
