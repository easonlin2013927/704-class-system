import {mailSettings} from '../../server/mail-provider.mjs';
import {connect} from 'cloudflare:sockets';
import {TARGETS,initialConfig,validateSchedule,scheduleStatus,probeTarget,recordChecks,backupHeartbeat,deliverNext} from './control.mjs';
import {sendGmail} from './smtp.mjs';
const emptyState=()=>({services:{},queue:[],history:[],backup:null});
const mailReady=env=>Boolean(mailSettings(env,true).available&&env.MONITOR_EMAIL_TO);
async function mail(env,event){
 if(!mailReady(env))throw Object.assign(new Error('SMTP_NOT_CONFIGURED'),{code:'SMTP_NOT_CONFIGURED'});
 const settings=mailSettings(env,true);
 const socket=connect({hostname:settings.host,port:465},{secureTransport:'on',allowHalfOpen:false});
 return sendGmail(socket,{user:settings.user,authUser:settings.authUser,password:settings.password,to:env.MONITOR_EMAIL_TO},event);
}
export class OperationsControl{
 constructor(state,env){this.state=state;this.env=env;this.pending=Promise.resolve();}
 async fetch(request){
  // Schedule reads must not share the queue for external probes or SMTP.
  if(new URL(request.url).pathname==='/schedule'){
   const config=await this.state.storage.get('config')||initialConfig();
   return Response.json(scheduleStatus(config.schedule));
  }
  const action=async()=>{
   try{
    let config=await this.state.storage.get('config')||initialConfig(),state=await this.state.storage.get('state')||emptyState();
    const path=new URL(request.url).pathname;
    const view=()=>({config:{...config,schedule:scheduleStatus(config.schedule)},state,mailConfigured:mailReady(this.env)});
    if(path==='/schedule')return Response.json(scheduleStatus(config.schedule));
    if(path==='/admin/config'&&request.method==='GET')return Response.json(view());
    if(path==='/admin/config'&&request.method==='PUT'){
     const value=await request.json();
     if(Object.hasOwn(value,'monitorEnabled')){if(typeof value.monitorEnabled!=='boolean')throw Object.assign(new Error('監測設定格式錯誤'),{status:400});config.monitorEnabled=value.monitorEnabled;}
     if(Object.hasOwn(value,'backupEnabled')){if(typeof value.backupEnabled!=='boolean')throw Object.assign(new Error('備份監測設定格式錯誤'),{status:400});config.backupEnabled=value.backupEnabled;}
     if(Object.hasOwn(value,'schedule'))config.schedule=validateSchedule(value.schedule);
     if(!config.monitorEnabled){state.queue=[];for(const row of Object.values(state.services))row.downSent=false;}
     await this.state.storage.put('config',config);await this.state.storage.put('state',state);return Response.json(view());
    }
    if(path==='/backup/heartbeat'){
     const value=await request.json();state=backupHeartbeat(state,value);
     if(value.phase==='configured')config.backupEnabled=true;
     await this.state.storage.put('config',config);await this.state.storage.put('state',state);return Response.json({ok:true,status:state.backup.status});
    }
    if(path==='/admin/test-email'){
     if(!mailReady(this.env))return Response.json({message:'監測寄件服務尚未設定'},{status:503});
     const last=await this.state.storage.get('lastTest')||0;if(Date.now()-last<60000)return Response.json({message:'請等待一分鐘再測試'},{status:429});
     await this.state.storage.put('lastTest',Date.now());
     const testDay=new Date().toISOString().slice(0,10),testQuota=await this.state.storage.get('testQuota')||{};
     if(testQuota.day===testDay&&testQuota.count>=5)return Response.json({message:'今日測試信已達五封上限'},{status:429});
     await this.state.storage.put('testQuota',{day:testDay,count:testQuota.day===testDay?testQuota.count+1:1});
     try{await mail(this.env,{subject:'704班級系統：外部監測測試',text:'這是外部監測服務的設定驗證信。主機故障與恢復通知將由這個獨立服務寄送。\nhttps://easonlin2013927.github.io/704-class-system/',messageId:crypto.randomUUID()});}
     catch(error){return Response.json({message:error.code==='SMTP_AUTH_REJECTED'?'寄件驗證失敗，請更新監測服務的寄件憑證。':'測試信尚未被寄件服務接受，請稍後重試。',code:'MONITOR_TEST_FAILED'},{status:422});}
     return Response.json({ok:true,accepted:true});
    }
    if(path==='/admin/retry-notifications'){
     for(const item of state.queue){item.attempts=0;item.nextAttempt=Date.now();}
     await this.state.storage.put('state',state);return Response.json(view());
    }
    if(path==='/tick'||path==='/admin/check'){
     if(!config.monitorEnabled)return Response.json(view());
     if(state.checkedAt&&Date.now()-Date.parse(state.checkedAt)<45000)return Response.json(view());
     const results=await Promise.all(TARGETS.map(target=>probeTarget(target)));
     state=recordChecks(state,Object.fromEntries(TARGETS.map((target,i)=>[target.id,results[i]])),config);
     // Persist the incident before attempting delivery so retries cannot create a new incident.
     await this.state.storage.put('state',state);
     if(mailReady(this.env))state=await deliverNext(state,event=>mail(this.env,event));
     await this.state.storage.put('state',state);return Response.json(view());
    }
    return Response.json({message:'找不到此功能'},{status:404});
   }catch(error){return Response.json({message:error.status?error.message:'外部監測服務暫時無法完成操作',code:error.code||'OPERATIONS_UNAVAILABLE'},{status:error.status||503});}
  };
  const result=this.pending.then(action);this.pending=result.catch(()=>{});return result;
 }
}
function getStore(env){return env.OPERATIONS_STORE.get(env.OPERATIONS_STORE.idFromName('operations-v1'));}
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==='/health')return Response.json({status:'ok'},{headers:{'Cache-Control':'no-store'}});
  if(path==='/schedule'&&request.method==='GET'){
   const result=await getStore(env).fetch(new Request('https://operations.internal/schedule'));
   return new Response(result.body,{status:result.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  }
  const backup=path==='/backup/heartbeat';
  const admin=['/admin/config','/admin/test-email','/admin/retry-notifications','/admin/check'].includes(path);
  if(!backup&&!admin)return Response.json({message:'找不到此功能'},{status:404});
  const expected=backup?env.BACKUP_HEARTBEAT_TOKEN:env.OPERATIONS_BRIDGE_TOKEN;
  if(!expected||request.headers.get('Authorization')!=='Bearer '+expected)return Response.json({message:'沒有操作權限'},{status:401});
  if(!['GET','PUT','POST'].includes(request.method)||(backup&&request.method!=='POST'))return Response.json({message:'不支援此方法'},{status:405});
  if(Number(request.headers.get('Content-Length'))>16384)return Response.json({message:'內容過長'},{status:413});
  if(request.method!=='GET'){
   const body=await request.text();if(new TextEncoder().encode(body).length>16384)return Response.json({message:'內容過長'},{status:413});
   return getStore(env).fetch(new Request('https://operations.internal'+path,{method:request.method,headers:{'Content-Type':'application/json'},body}));
  }
  return getStore(env).fetch(new Request('https://operations.internal'+path));
 },
 async scheduled(_event,env,ctx){ctx.waitUntil(getStore(env).fetch(new Request('https://operations.internal/tick',{method:'POST'})).then(response=>{if(!response.ok)console.error('Operations monitor tick failed');}).catch(()=>console.error('Operations monitor unavailable')));},
};
