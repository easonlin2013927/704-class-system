import {setMotionBusy} from './ui-motion.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const taipeiTime=value=>value?new Date(value).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'尚無紀錄';
export function maintenanceDescription(banner){
 const plan=banner?.maintenance?.schedule;
 if(plan?.active)return `${plan.reason}。預計恢復：${taipeiTime(plan.endsAt)}（台北時間）。`;
 return '檢修結束後即可重新登入。';
}
export function maintenanceNotice(banner){
 const plan=banner?.maintenance?.schedule;
 if(!plan?.upcoming)return '';
 return `<aside class="maintenance-plan-notice" role="status"><strong>系統檢修預告</strong><p>${escape(plan.reason)}</p><p>${escape(taipeiTime(plan.startsAt))} 至 ${escape(taipeiTime(plan.endsAt))}（台北時間）</p></aside>`;
}
export function operationsMarkup(){return `<section class="editor-card" id="operations-settings"><h2>外部監測、備份與檢修排程</h2><p class="muted">監測與排程由主機以外的服務執行。檢修排程期間僅管理員可登入；排程結束不會關閉手動檢修開關。</p><p data-ops-status role="status">載入中…</p><form data-ops-form hidden><label class="switch-row"><input name="monitorEnabled" type="checkbox"><span class="switch" aria-hidden="true"></span><span>啟用外部故障監測與通知</span></label><label class="switch-row"><input name="backupEnabled" type="checkbox"><span class="switch" aria-hidden="true"></span><span>監測備份是否逾期（不會停用電腦上的備份排程）</span></label><div data-ops-summary></div><hr><h3>預定檢修</h3><label class="switch-row"><input name="scheduleEnabled" type="checkbox"><span class="switch" aria-hidden="true"></span><span>啟用這次檢修排程</span></label><label>開始時間（台北 UTC+8）<input name="startsAt" type="datetime-local"></label><label>預計結束時間（台北 UTC+8）<input name="endsAt" type="datetime-local"></label><label>公開檢修原因<textarea name="reason" maxlength="280" rows="3" placeholder="例如：更新主機與驗證資料備份"></textarea></label><p class="helper">寄送檢修通知使用已儲存的排程或目前的檢修模式，並寄往已驗證的電子郵件信箱。修改排程後請先儲存。原因會顯示在登入頁，請勿填入學生資料、帳密或主機內部資訊。預計時間不是恢復服務的保證。</p><button class="primary-button" type="submit">儲存監測與排程</button><button class="secondary-button" type="button" data-ops-notice data-motion-managed>寄送檢修通知</button><button class="secondary-button" type="button" data-ops-refresh>重新整理狀態</button><button class="secondary-button" type="button" data-ops-retry>重試失敗通知</button></form></section>`;}
const inputTime=value=>value?new Date(Date.parse(value)+8*3600000).toISOString().slice(0,16):'';
export async function mountOperations(host,cloud){
 let lastValue;
 const status=host.querySelector('[data-ops-status]'),form=host.querySelector('[data-ops-form]');
 const field=name=>form.querySelector(`[name="${name}"]`);
 const enabled=()=>{for(const name of ['startsAt','endsAt','reason'])field(name).required=field('scheduleEnabled').checked;};
 const show=value=>{
  if(!host.isConnected)return;
  value={...value,maintenanceNotice:value.maintenanceNotice??lastValue?.maintenanceNotice};lastValue=value;const config=value.config;
  field('monitorEnabled').checked=config.monitorEnabled;field('backupEnabled').checked=config.backupEnabled;field('scheduleEnabled').checked=config.schedule.enabled;
  field('startsAt').value=inputTime(config.schedule.startsAt);field('endsAt').value=inputTime(config.schedule.endsAt);field('reason').value=config.schedule.reason||'';enabled();
  const labels={up:'正常',down:'持續異常',unknown:'尚在確認'};
  const services=value.state?.services||{},backup=value.state?.backup;
  host.querySelector('[data-ops-summary]').innerHTML=`<p>最後檢查：${escape(taipeiTime(value.state?.checkedAt))}</p><p>API：${escape(labels[services.api?.status]||'尚無紀錄')}；網站：${escape(labels[services.website?.status]||'尚無紀錄')}</p><p>故障通知寄件：${value.mailConfigured?'已設定':'尚未設定'}；最近故障通知：${escape(value.state?.lastNotification?.status||'尚無紀錄')}</p><p>備份：${escape(({verified:'已完成還原驗證',running:'執行中',failed:'失敗',never:'尚未執行'})[backup?.status]||'尚未設定')}；最後成功：${escape(taipeiTime(backup?.lastVerifiedAt))}</p>`;
  const notice=value.maintenanceNotice,button=host.querySelector('[data-ops-notice]');
  button.disabled=!notice?.available||!notice.mailConfigured||!notice.externalEnabled||!(notice.manualEnabled||config.schedule.active||config.schedule.upcoming);
  button.title=!notice?.available?'主機尚未提供檢修郵件功能':!notice.mailConfigured?'電子郵件寄件服務尚未設定':!notice.externalEnabled?'請先開啟全站電子郵件通知':!(notice.manualEnabled||config.schedule.active||config.schedule.upcoming)?'請先儲存檢修排程或開啟檢修模式':'';
  setMotionBusy(button,false);
  const latest=notice?.latest;
  host.querySelector('[data-ops-summary]').insertAdjacentHTML('beforeend','<p>檢修通知：'+(!notice?.available?'等待主機更新':!notice.mailConfigured?'寄件服務尚未設定':!notice.externalEnabled?'全站電子郵件通知已關閉':latest?'待寄 '+latest.pending+' 封、服務已接受 '+latest.sent+' 封、重試中 '+latest.retrying+' 封':'尚無寄送紀錄')+'</p>');
  status.textContent=config.schedule.active?'目前在預定檢修期間。':config.schedule.upcoming?'已設定檢修預告。':config.schedule.expired?'上次檢修排程已結束。':'尚未設定未來的檢修排程。';form.hidden=false;
 };
 try{show(await boundedUIRequest(signal=>cloud.operationsSettings({signal})));}catch(error){if(host.isConnected)status.textContent=error.message;return;}
 field('scheduleEnabled').onchange=enabled;
 form.onsubmit=async event=>{
  event.preventDefault();const button=form.querySelector('[type="submit"]');button.disabled=true;
  try{
   const scheduled=field('scheduleEnabled').checked;
   const schedule=scheduled?{enabled:true,startsAt:new Date(field('startsAt').value+':00+08:00').toISOString(),endsAt:new Date(field('endsAt').value+':00+08:00').toISOString(),reason:field('reason').value}:{enabled:false};
   show(await cloud.saveOperations({monitorEnabled:field('monitorEnabled').checked,backupEnabled:field('backupEnabled').checked,schedule}));
   status.textContent+=' 已儲存。';
  }catch(error){if(host.isConnected)status.textContent=error.message;}finally{button.disabled=false;}
 };
 for(const [selector,action] of [['[data-ops-notice]','maintenance-notice'],['[data-ops-refresh]','refresh'],['[data-ops-retry]','retry-notifications']])host.querySelector(selector).onclick=async event=>{
  const button=event.currentTarget;button.disabled=true;setMotionBusy(button,true);
  try{
   const value=await boundedUIRequest(signal=>action==='refresh'?cloud.operationsSettings({signal}):cloud.operationsAction(action,{signal}));
   if(action==='maintenance-notice')status.textContent=(value.reused?'這次檢修通知已建立，不會重複寄送。':'檢修通知已加入郵件佇列。')+' '+value.accounts+' 位使用者、'+value.mailboxes+' 個已驗證信箱；請重新整理狀態查看寄送進度。';else show(value);
  }catch(error){if(host.isConnected)status.textContent=error.message;}
  finally{setMotionBusy(button,false);button.disabled=action==='maintenance-notice'?noticeUnavailable(lastValue):false;}

 };
}

function noticeUnavailable(value){const notice=value?.maintenanceNotice;return !notice?.available||!notice.mailConfigured||!notice.externalEnabled||!(notice.manualEnabled||value.config.schedule.active||value.config.schedule.upcoming);}
export async function boundedUIRequest(action,timeoutMs=18000){const controller=new AbortController();let timer;try{return await Promise.race([action(controller.signal),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('操作逾時，請重新整理狀態確認結果後再試。'));},timeoutMs);})]);}finally{clearTimeout(timer);}}
