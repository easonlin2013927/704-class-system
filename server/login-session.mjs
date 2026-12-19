import {portalAcceptsRole} from './login-portals.mjs';
export const loginCancelled=signal=>signal?.reason?.code==='LOGIN_BUSY'?signal.reason:Object.assign(Error('登入已取消'),{name:'AbortError',status:499});
function checkSignal(signal){if(signal?.aborted)throw loginCancelled(signal);}
export async function runLoginRequest(response,action,{timeoutMs=12000}={}){
 const controller=new AbortController();
 const busy=Object.assign(Error('目前登入人數較多，請稍候再試。'),{status:503,code:'LOGIN_BUSY',retryAfter:3});
 const close=()=>controller.abort();response.once('close',close);
 let rejectAbort;const aborted=new Promise((_,reject)=>rejectAbort=reject);
 const onAbort=()=>rejectAbort(loginCancelled(controller.signal));controller.signal.addEventListener('abort',onAbort,{once:true});
 const timer=setTimeout(()=>controller.abort(busy),timeoutMs);
 try{return await Promise.race([Promise.resolve().then(()=>action(controller.signal)),aborted]);}
 finally{clearTimeout(timer);response.off?.('close',close);controller.signal.removeEventListener('abort',onAbort);}
}
async function acquire(db,signal){
 checkSignal(signal);const pending=db.connect();if(!signal)return pending;
 let abort;const aborted=new Promise((_,reject)=>{abort=()=>reject(loginCancelled(signal));signal.addEventListener('abort',abort,{once:true});});
 // A pool connection obtained after cancellation must never remain checked out.
 const connection=pending.then(client=>{if(signal.aborted){client.release();throw loginCancelled(signal);}return client;});
 try{return await Promise.race([connection,aborted]);}finally{signal.removeEventListener('abort',abort);}
}
export async function commitLoginSession({db,account,portal,signal,tokenHash,remember,userAgent,binding,refund}){
 const client=await acquire(db,signal);let open=false,committed=false;
 try{
  checkSignal(signal);await client.query('begin');open=true;
  await client.query("set local statement_timeout='1500ms'");
  await client.query("set local lock_timeout='1000ms'");
  const maintenance=(await client.query('select enabled from system_maintenance704 where id=1 for share')).rows[0];
  const current=(await client.query('select * from accounts704 where id=$1 for share',[account.id])).rows[0];
  if(!maintenance||!current||current.disabled)throw Object.assign(Error('帳號目前無法登入'),{status:403});
  if(maintenance.enabled&&current.role!=='admin')throw Object.assign(Error('目前系統檢修中，請稍後再試'),{status:503,code:'SYSTEM_MAINTENANCE'});
  if(!portalAcceptsRole(portal,current.role)||(!binding&&current.password_hash!==account.password_hash))throw Object.assign(Error('帳號狀態已變更，請重新登入'),{status:403});
  if(binding){const linked=(await client.query('select id from account_login_providers704 where id=$1 and account_id=$2 and firebase_user_id=$3 for share',[binding.bindingId,current.id,binding.userId])).rows[0];if(!linked)throw Object.assign(Error('登入綁定已變更，請重新登入'),{status:403});}
  checkSignal(signal);
  await client.query("insert into sessions704(token_hash,account_id,expires_at,user_agent,firebase_user_id,firebase_email,firebase_binding_id) values($1,$2,case when $3 then 'infinity'::timestamptz else now()+interval '8 hours' end,$4,$5,$6,$7)",[tokenHash,current.id,remember,userAgent,binding?.userId||null,binding?.email||null,binding?.bindingId||null]);
  await refund(client);checkSignal(signal);
  await client.query('commit');open=false;committed=true;
  if(signal?.aborted){await client.query('delete from sessions704 where token_hash=$1',[tokenHash]);throw loginCancelled(signal);}
  return current;
 }catch(error){if(open)await client.query('rollback').catch(()=>{});if(committed&&signal?.aborted)await client.query('delete from sessions704 where token_hash=$1',[tokenHash]).catch(()=>{});throw error;}
 finally{client.release();}
}
