import {cloud} from './cloud.js';
import {openDialog,closeDialog} from './dialog-motion.js';
import {requestSecurityCode} from './otp.js';

export function mountPasswordRecovery(host,portal){
 if(!host)return;
 const trigger=document.createElement('button');
 trigger.type='button';trigger.className='secondary-button wide';trigger.dataset.passwordReset='';trigger.textContent='忘記密碼／重設密碼';
 host.append(trigger);
 trigger.addEventListener('click',()=>{
  const dialog=document.createElement('dialog');dialog.className='form-dialog password-recovery-dialog';
  dialog.setAttribute('aria-labelledby','password-recovery-title');
  dialog.innerHTML='<section class="editor-card"><h2 id="password-recovery-title">重設系統密碼</h2><p>輸入系統帳號。若帳號符合，系統會寄送 6 位數驗證碼至管理員設定的主信箱；不需要安裝應用程式即可完成。</p><form><label>系統帳號<input name="account" autocomplete="username" required maxlength="254"></label><button type="submit" class="primary-button">寄送驗證碼</button><p role="status" data-recovery-status></p></form><button type="button" class="secondary-button" data-recovery-close>取消</button></section>';
  const form=dialog.querySelector('form'),status=dialog.querySelector('[role=status]');
  const previous=document.activeElement;
  dialog.querySelector('[data-recovery-close]').onclick=()=>closeDialog(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});},{once:true});
  form.onsubmit=async event=>{
   event.preventDefault();const button=form.querySelector('[type=submit]');
   if(button.disabled)return;
   const data=Object.fromEntries(new FormData(form));button.disabled=true;button.setAttribute('aria-busy','true');status.textContent='正在處理寄送要求…';
   try{
    await closeDialog(dialog);
    await requestSecurityCode({title:'輸入重設驗證碼',publicRecovery:true,request:()=>cloud.emailAction('password-reset/request',{account:data.account.trim(),portal}),verify:credentials=>cloud.emailAction('password-reset/code/verify',credentials),confirm:credentials=>cloud.emailAction('password-reset/code/confirm',credentials),successMessage:'系統密碼已更新，舊登入狀態已登出。請返回對應入口登入。'});
   }catch(error){if(error.code!=='USER_CANCELLED'){status.textContent=error.message;if(!dialog.isConnected)document.body.append(dialog);openDialog(dialog);}}
   finally{button.disabled=false;button.removeAttribute('aria-busy');}
  };
  document.body.append(dialog);openDialog(dialog);form.querySelector('input').focus();
 });
}
