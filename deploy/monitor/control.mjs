export const TARGETS=[
 {id:'api',name:'系統 API',url:'https://704-announcement-api.easonlin2013927.workers.dev/health',json:true},
 {id:'website',name:'系統網站',url:'https://easonlin2013927.github.io/704-class-system/',json:false},
];
export const initialConfig=()=>({monitorEnabled:true,backupEnabled:false,schedule:{enabled:false,startsAt:null,endsAt:null,reason:''}});
const bad=message=>Object.assign(new Error(message),{status:400});
export function validateSchedule(value,now=Date.now()){
 if(!value||typeof value.enabled!=='boolean')throw bad('請確認檢修排程設定');
 if(!value.enabled)return {enabled:false,startsAt:null,endsAt:null,reason:''};
 const start=Date.parse(value.startsAt),end=Date.parse(value.endsAt);
 const reason=typeof value.reason==='string'?value.reason.trim():'';
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end<=now||start>now+180*86400000||end-start>7*86400000||end-start<60000)throw bad('檢修時間需有效、結束晚於開始，期間為一分鐘至七天');
 if(!reason||reason.length>280||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(reason))throw bad('請填寫 280 字以內的公開檢修原因');
 return {enabled:true,startsAt:new Date(start).toISOString(),endsAt:new Date(end).toISOString(),reason};
}
export function scheduleStatus(schedule,now=Date.now()){
 const value=schedule||initialConfig().schedule;
 const active=value.enabled&&Date.parse(value.startsAt)<=now&&now<Date.parse(value.endsAt);
 return {...value,active:Boolean(active),upcoming:Boolean(value.enabled&&Date.parse(value.startsAt)>now),expired:Boolean(value.enabled&&Date.parse(value.endsAt)<=now)};
}
export function mergeMaintenance(manual,schedule){
 const plan=schedule||scheduleStatus(null);
 return {...manual,enabled:Boolean(manual?.enabled||plan.active),source:manual?.enabled?'manual':plan.active?'schedule':'none',schedule:plan};
}
export async function probeTarget(target,{fetchImpl=fetch,timeoutMs=6000}={}){
 const started=Date.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl(target.url,{cache:'no-store',redirect:'manual',signal:controller.signal,headers:{'User-Agent':'704-external-monitor'}});
  if(!response.ok)return {ok:false,reason:'HTTP_'+response.status,latencyMs:Date.now()-started};
  if(target.json){const value=await response.json();if(value?.status!=='ok')return {ok:false,reason:'INVALID_HEALTH',latencyMs:Date.now()-started};}
  else{const text=await response.text();if(!text.includes('704班級系統')||!text.includes('app-'))return {ok:false,reason:'INVALID_WEBSITE',latencyMs:Date.now()-started};}
  return {ok:true,reason:'OK',latencyMs:Date.now()-started};
 }catch{return {ok:false,reason:controller.signal.aborted?'TIMEOUT':'NETWORK',latencyMs:Date.now()-started};}
 finally{clearTimeout(timer);}
}
function enqueue(state,event,now){
 if(state.queue.some(item=>item.key===event.key)||state.history.some(item=>item.key===event.key))return;
 state.queue.push({...event,id:crypto.randomUUID(),createdAt:new Date(now).toISOString(),attempts:0,nextAttempt:now});
}
export function recordChecks(state,checks,config,now=Date.now()){
 state??={services:{},queue:[],history:[],backup:null};
 state.checkedAt=new Date(now).toISOString();
 const plan=scheduleStatus(config.schedule,now);
 for(const target of TARGETS){
  const check=checks[target.id];if(!check)continue;
  const row=state.services[target.id]??={status:'unknown',failures:0,successes:0,downSent:false};
  Object.assign(row,{lastCheckedAt:state.checkedAt,lastReason:check.reason,latencyMs:check.latencyMs});
  if(check.ok){
   row.failures=0;row.successes++;row.muted=false;row.firstFailedAt=null;
   if(row.successes>=2){
    if(row.status==='down'){
     state.queue=state.queue.filter(item=>!(item.kind==='outage'&&item.incidentId===row.incidentId));
     if(row.downSent)enqueue(state,{key:'recovery:'+row.incidentId,kind:'recovery',target:target.id,incidentId:row.incidentId,startedAt:row.startedAt},now);
    }
    row.status='up';row.downSent=false;row.incidentId=null;
   }
  }else{
   row.successes=0;row.failures++;
   if(row.failures===1)row.firstFailedAt=new Date(now).toISOString();
   if(row.failures>=3){
    if(row.status!=='down'){row.status='down';row.startedAt=row.firstFailedAt;row.incidentId=crypto.randomUUID();row.downSent=false;}
    const muted=target.id==='api'&&(plan.active||(state.backup?.status==='running'&&Date.parse(state.backup.pauseUntil)>now));
    row.muted=Boolean(muted);
    if(muted)state.queue=state.queue.filter(item=>!(item.kind==='outage'&&item.incidentId===row.incidentId));
    if(!muted&&!row.downSent)enqueue(state,{key:'outage:'+row.incidentId,kind:'outage',target:target.id,incidentId:row.incidentId,startedAt:row.startedAt,reason:row.lastReason},now);
   }
  }
 }
 if(config.backupEnabled){
  const last=state.backup?.lastVerifiedAt||state.backup?.configuredAt;
  if(last&&now-Date.parse(last)>36*3600000)enqueue(state,{key:'backup-stale:'+new Date(now).toISOString().slice(0,10),kind:'backup-stale',startedAt:last},now);
 }
 return state;
}
export function backupHeartbeat(state,value,now=Date.now()){
 if(!value||!['configured','start','verified','failed'].includes(value.phase)||typeof value.jobId!=='string'||!/^[a-zA-Z0-9-]{8,80}$/.test(value.jobId))throw bad('備份回報格式錯誤');
 state??={services:{},queue:[],history:[],backup:null};
 const old=state.backup||{},at=new Date(now).toISOString();
 if(value.phase==='configured'){state.backup={...old,configuredAt:old.configuredAt||at,status:old.status||'never'};return state;}
 if(value.phase==='start'){state.backup={...old,jobId:value.jobId,status:'running',startedAt:at,pauseUntil:new Date(now+10*60000).toISOString()};return state;}
 if(old.jobId!==value.jobId)throw bad('備份工作編號不符');
 if(value.phase==='verified'){
  if(value.databaseVerified!==true||value.archiveVerified!==true||!/^([a-f0-9]{8}|[a-f0-9]{64})$/.test(value.snapshotId||''))throw bad('備份尚未完成驗證');
  state.backup={...old,status:'verified',completedAt:at,lastVerifiedAt:at,pauseUntil:null,snapshotId:value.snapshotId,databaseVerified:true,archiveVerified:true,errorCode:null};
  state.queue=state.queue.filter(item=>item.kind!=='backup-stale');
 }else{
  const allowed=['BACKUP_EXPORT_FAILED','BACKUP_TRANSFER_FAILED','BACKUP_STORAGE_FAILED','BACKUP_RESTORE_FAILED','BACKUP_SETUP_FAILED'];
  if(!allowed.includes(value.errorCode))throw bad('備份錯誤代碼不符');
  state.backup={...old,status:'failed',completedAt:at,pauseUntil:null,errorCode:value.errorCode};
  enqueue(state,{key:'backup-failed:'+value.jobId,kind:'backup-failed',reason:value.errorCode},now);
 }
 return state;
}
export function notificationText(event){
 const name=TARGETS.find(t=>t.id===event.target)?.name||'系統備份';
 const titles={outage:'持續故障',recovery:'已恢復', 'backup-failed':'備份失敗','backup-stale':'備份超過預期時間',test:'監測通知測試'};
 return {subject:`704班級系統：${name}${titles[event.kind]||'狀態通知'}`,text:[`704 班級系統外部監測：${name}${titles[event.kind]||''}`,`事件時間（UTC）：${event.createdAt}`,event.startedAt?`首次異常／最後成功（UTC）：${event.startedAt}`:'',event.reason?`診斷代碼：${event.reason}`:'','通知來自主機以外的監測服務。若為故障，請先確認掛載磁碟、Docker、資料庫及 Tunnel。','https://easonlin2013927.github.io/704-class-system/'].filter(Boolean).join('\n')};
}
export async function deliverNext(state,sendMail,now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10);
 if(state.deliveryDay!==day){state.deliveryDay=day;state.sentToday=0;}
 const event=state.queue.find(item=>item.attempts<3&&item.nextAttempt<=now);
 if(!event)return state;
 if(state.sentToday>=20){state.lastNotification={status:'limited',code:'SMTP_DAILY_LIMIT',at:new Date(now).toISOString()};return state;}
 event.attempts++;
 try{
  const result=await sendMail({...notificationText(event),messageId:event.id});
  if(result?.accepted!==true)throw Error('SMTP_NOT_ACCEPTED');
  state.sentToday++;
  if(event.kind==='outage'&&state.services[event.target]?.incidentId===event.incidentId)state.services[event.target].downSent=true;
  state.queue=state.queue.filter(item=>item.id!==event.id);state.history.push({...event,status:'accepted',completedAt:new Date(now).toISOString()});
  state.lastNotification={status:'accepted',kind:event.kind,at:new Date(now).toISOString()};
 }catch(error){
  event.nextAttempt=now+Math.min(3600000,60000*2**event.attempts);
  state.lastNotification={status:'failed',kind:event.kind,at:new Date(now).toISOString(),code:/^SMTP_[A-Z_]+$/.test(error.code||'')?error.code:'SMTP_FAILED'};
 }
 state.history=state.history.slice(-30);return state;
}
