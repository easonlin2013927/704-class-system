import {cloud} from './cloud.js';
import {openDialog,closeDialog} from './dialog-motion.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const timestamp=value=>typeof value==='number'?(value<1e12?value*1000:value):Date.parse(value);

export function requestSecurityCode({action,payload,request=()=>cloud.securityCode('request',{action,payload}),verify,confirm,title='確認主信箱',successMessage='操作已完成',publicRecovery=false}){
 const previous=document.activeElement,dialog=document.createElement('dialog');
 dialog.className='form-dialog otp-dialog';dialog.setAttribute('aria-labelledby','otp-title');
 dialog.innerHTML=`<section class="editor-card"><div class="otp-progress" aria-label="操作進度"><span data-otp-step>1 / ${publicRecovery?'3':'2'}</span><span>安全確認</span></div><div class="otp-mark" data-otp-mark aria-hidden="true"></div><h2 id="otp-title">${esc(title)}</h2><p data-otp-description>${publicRecovery?'若帳號符合，系統會寄送驗證碼至主信箱。':'系統將確認可用的安全驗證方式。'}</p><form><div data-otp-code-page><label class="otp-label" for="security-otp">6 位數驗證碼</label><div class="otp-entry"><div class="otp-cells" aria-hidden="true">${'<span></span>'.repeat(6)}</div><input id="security-otp" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" aria-label="6 位數驗證碼" required></div><p class="otp-time" data-otp-time></p></div><label data-otp-current hidden>目前密碼<input name="current_password" type="password" autocomplete="current-password" maxlength="1024"></label>${publicRecovery?'<div data-otp-password-page hidden><label>新密碼<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="256"></label><label>再次輸入新密碼<input name="confirmation" type="password" autocomplete="new-password" minlength="8" maxlength="256"></label></div>':''}<p class="otp-status" role="status" aria-live="polite" data-otp-status></p><button type="submit" class="primary-button wide" disabled data-otp-submit>${publicRecovery?'繼續設定密碼':'確認並執行'}</button></form><div class="otp-actions"><button type="button" class="secondary-button" disabled data-otp-resend>重新寄送</button><button type="button" class="secondary-button" data-otp-cancel>取消</button></div></section>`;
 const form=dialog.querySelector('form'),input=form.elements.code,cells=[...dialog.querySelectorAll('.otp-cells span')],status=dialog.querySelector('[data-otp-status]'),submit=dialog.querySelector('[data-otp-submit]'),resend=dialog.querySelector('[data-otp-resend]'),cancel=dialog.querySelector('[data-otp-cancel]'),description=dialog.querySelector('[data-otp-description]');
 let challenge,expiry=0,resendAt=0,busy=false,settled=false,finished=false,passwordStage=false,passwordMode=false,locked=false,timer,successValue;
 let resolve,reject;const result=new Promise((yes,no)=>{resolve=yes;reject=no;});
 const paint=()=>cells.forEach((cell,i)=>{cell.textContent=input.value[i]||'';cell.toggleAttribute('data-active',document.activeElement===input&&i===Math.min(input.selectionStart??input.value.length,5));});
 const tick=()=>{
  const left=Math.max(0,Math.ceil((expiry-Date.now())/1000)),wait=Math.max(0,Math.ceil((resendAt-Date.now())/1000));
  dialog.querySelector('[data-otp-time]').textContent=challenge?(left?`驗證碼有效時間 ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`:'驗證碼已過期，請重新寄送。'):'';
  if(publicRecovery&&passwordStage&&!left&&!busy&&!finished){
   passwordStage=false;dialog.querySelector('[data-otp-code-page]').hidden=false;dialog.querySelector('[data-otp-password-page]').hidden=true;input.required=true;
   for(const field of dialog.querySelectorAll('[data-otp-password-page] input')){field.required=false;field.value='';}
   dialog.querySelector('[data-otp-step]').textContent='1 / 3';dialog.querySelector('h2').textContent=title;submit.textContent='繼續設定密碼';status.textContent='驗證碼已過期，請重新寄送。';status.dataset.error='';input.focus();
  }
  resend.hidden=passwordMode&&left>0;resend.textContent=passwordMode?'重新確認':wait?`重新寄送（${wait} 秒）`:'重新寄送';resend.disabled=busy||wait>0;submit.disabled=busy||!challenge||!left||locked;
 };
 const setBusy=value=>{busy=value;dialog.toggleAttribute('data-otp-busy',value);form.setAttribute('aria-busy',String(value));input.disabled=value||finished;cancel.disabled=value;for(const field of form.querySelectorAll('[type=password]'))field.disabled=value;tick();};
 const fail=error=>{
  status.textContent=error.message||'操作失敗，請重試。';status.dataset.error='';
  if(['OTP_LOCKED','SECURITY_CODE_LOCKED','OTP_ATTEMPTS_EXCEEDED'].includes(error.code)){locked=true;status.textContent='錯誤次數已達上限，請重新寄送驗證碼。';}tick();
 };
 const send=async()=>{
  setBusy(true);status.textContent='正在取得安全確認方式…';delete status.dataset.error;
  try{
   const next=await request();if(settled)return;challenge=next;passwordMode=next.mode==='password';
   if(publicRecovery){passwordStage=false;dialog.querySelector('[data-otp-password-page]').hidden=true;for(const field of dialog.querySelectorAll('[data-otp-password-page] input')){field.required=false;field.value='';}dialog.querySelector('[data-otp-step]').textContent='1 / 3';dialog.querySelector('h2').textContent=title;submit.textContent='繼續設定密碼';}
   dialog.querySelector('[data-otp-current]').hidden=!passwordMode;form.elements.current_password.required=passwordMode;input.required=!passwordMode;dialog.querySelector('[data-otp-code-page]').hidden=passwordMode;
   expiry=timestamp(next.expiresAt);resendAt=Date.now()+Number(next.resendAfter??60)*1000;locked=false;input.value='';paint();
   description.textContent=passwordMode?'尚未設定管理員主信箱。請輸入目前密碼確認此操作。':publicRecovery?'若帳號符合，6 位數驗證碼會加入寄送佇列，寄至主信箱。':`寄至 ${next.maskedAddress||'主信箱'} 的驗證碼已加入寄送佇列。`;
   status.textContent=passwordMode?'密碼確認成功後才執行操作。':'請檢查收件匣與垃圾郵件。';
  }catch(error){if(!settled)fail(error);}finally{if(!settled){setBusy(false);(passwordMode?form.elements.current_password:input).focus();}}
 };
 dialog.addEventListener('close',()=>{
  clearInterval(timer);dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});
  if(!settled){settled=true;if(finished)resolve(successValue);else reject(Object.assign(Error('已取消驗證'),{code:'USER_CANCELLED'}));}
 },{once:true});
 dialog.addEventListener('cancel',event=>{event.preventDefault();if(!busy||finished)closeDialog(dialog);});
 cancel.onclick=()=>closeDialog(dialog);resend.onclick=()=>{if(!resend.disabled)send();};
 input.addEventListener('input',()=>{input.value=input.value.replace(/[^0-9]/g,'').slice(0,6);paint();});
 input.addEventListener('paste',event=>{event.preventDefault();input.value=(event.clipboardData.getData('text')||'').replace(/[^0-9]/g,'').slice(0,6);input.setSelectionRange(input.value.length,input.value.length);paint();});
 for(const event of ['focus','blur','click','keyup'])input.addEventListener(event,paint);
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled||(!passwordMode&&!/^[0-9]{6}$/.test(input.value)))return;
  if(publicRecovery&&!passwordStage){
   setBusy(true);delete status.dataset.error;status.textContent='正在確認驗證碼…';
   try{
    if(typeof verify!=='function'||(await verify({challengeId:challenge.challengeId,code:input.value}))?.ok!==true)throw Error('無法確認驗證碼，請稍後重試。');
    if(settled)return;
    passwordStage=true;dialog.querySelector('[data-otp-code-page]').hidden=true;dialog.querySelector('[data-otp-password-page]').hidden=false;input.required=false;
    for(const field of dialog.querySelectorAll('[data-otp-password-page] input'))field.required=true;
    dialog.querySelector('[data-otp-step]').textContent='2 / 3';dialog.querySelector('h2').textContent='設定新密碼';status.textContent='驗證碼已確認。請設定至少 8 個字元的新密碼。';submit.textContent='儲存新密碼';
   }catch(error){if(!settled)fail(error);}
   finally{if(!settled){setBusy(false);(passwordStage?form.elements.password:input).focus();}}
   return;
  }
  if(publicRecovery&&form.elements.password.value!==form.elements.confirmation.value){status.textContent='兩次輸入的新密碼不相同。';status.dataset.error='';return;}
  setBusy(true);delete status.dataset.error;status.textContent='正在確認並執行…';
  try{
   successValue=await confirm({challengeId:challenge.challengeId,...(passwordMode?{current_password:form.elements.current_password.value}:{code:input.value}),...(publicRecovery?{password:form.elements.password.value}:{})});
   finished=true;dialog.removeAttribute('data-otp-busy');clearInterval(timer);dialog.setAttribute('data-otp-success','');const ring=document.createElement('span');ring.className='feedback-success-ring';dialog.querySelector('[data-otp-mark]').append(ring);dialog.querySelector('[data-otp-step]').textContent=publicRecovery?'3 / 3':'2 / 2';dialog.querySelector('h2').textContent='完成';description.textContent=successMessage;form.hidden=true;resend.hidden=true;cancel.disabled=false;cancel.textContent='完成';cancel.focus();
  }catch(error){
   fail(error);
   if(publicRecovery){passwordStage=false;dialog.querySelector('[data-otp-code-page]').hidden=false;dialog.querySelector('[data-otp-password-page]').hidden=true;input.required=true;for(const field of dialog.querySelectorAll('[data-otp-password-page] input'))field.required=false;dialog.querySelector('[data-otp-step]').textContent='1 / 3';dialog.querySelector('h2').textContent=title;submit.textContent='繼續設定密碼';}
   setBusy(false);(passwordMode?form.elements.current_password:input).focus();
  }
 };
 document.body.append(dialog);openDialog(dialog);timer=setInterval(tick,250);send();return result;
}
