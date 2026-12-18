import {mailSettings} from './mail-provider.mjs';
import {randomUUID} from 'node:crypto';
const prefix='{"format":"704-maintenance-notice",';
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
export function maintenancePayload(schedule,manual,now=Date.now()){
 if(schedule?.enabled&&!(Number.isFinite(Date.parse(schedule.endsAt))&&Date.parse(schedule.endsAt)<=now)){
  const start=Date.parse(schedule.startsAt),end=Date.parse(schedule.endsAt),reason=typeof schedule.reason==='string'?schedule.reason.trim():'';
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=now||end<=start||end-start>7*86400000||!reason||reason.length>280)fail(409,'請先儲存有效的檢修排程，再寄送通知');
  return {format:'704-maintenance-notice',version:1,mode:'schedule',startsAt:new Date(start).toISOString(),endsAt:new Date(end).toISOString(),reason};
 }
 if(!manual?.enabled)fail(409,'請先儲存檢修排程或開啟檢修模式，再寄送通知');
 return {format:'704-maintenance-notice',version:1,mode:'manual',startsAt:null,endsAt:null,reason:'目前系統檢修中，請稍後再試。',manualUpdatedAt:new Date(manual.updated_at).toISOString()};
}
export function createMaintenanceNotices(db,{env=process.env}={}){
 const configured=()=>mailSettings(env).available;
 const admin=user=>{if(user?.role!=='admin')fail(403,'只有管理員可以寄送檢修通知');};
 async function summary(client,id){
  const job=(await client.query('select id,created_at from broadcast_jobs where id=$1 and message like $2',[id,prefix+'%'])).rows[0];if(!job)return null;
  const counts=(await client.query(`select count(*)::int as mailboxes,count(*) filter(where d.status='sent')::int as sent,count(*) filter(where d.status='pending')::int as pending,count(*) filter(where d.status='pending' and d.attempts>0)::int as retrying,count(*) filter(where d.status not in ('pending','sent'))::int as cancelled from school_mail_deliveries d join school_mail_queue q on q.id=d.queue_id where q.source_job=$1 and q.kind='maintenance'`,[id])).rows[0];
  const accounts=(await client.query("select count(*)::int as n from school_mail_queue where source_job=$1 and kind='maintenance'",[id])).rows[0].n;return {...job,...counts,accounts};
 }
 return {
  async status(user){admin(user);const manual=(await db.query('select enabled,updated_at from system_maintenance704 where id=1')).rows[0];const gate=(await db.query('select external_enabled from school_notification_gate where id=1')).rows[0];const latest=(await db.query('select id from broadcast_jobs where message like $1 order by created_at desc,id limit 1',[prefix+'%'])).rows[0];return {mailConfigured:configured(),externalEnabled:Boolean(gate?.external_enabled),manualEnabled:Boolean(manual?.enabled),latest:latest?await summary(db,latest.id):null};},
  async create(user,schedule){
   admin(user);if(!configured())fail(409,'電子郵件寄件服務尚未設定，請先完成寄件設定');
   const client=await db.connect();try{
    await client.query('begin');await client.query("select pg_advisory_xact_lock(hashtext('704-maintenance-notice'))");
    if(!(await client.query('select external_enabled from school_notification_gate where id=1 for update')).rows[0]?.external_enabled)fail(409,'全站電子郵件通知目前已關閉，請先開啟再寄送');
    const manual=(await client.query('select enabled,updated_at from system_maintenance704 where id=1')).rows[0],payload=JSON.stringify(maintenancePayload(schedule,manual));
    const existing=(await client.query('select id from broadcast_jobs where message=$1 order by created_at desc limit 1',[payload])).rows[0];
    if(existing){const result=await summary(client,existing.id);await client.query('commit');return {...result,reused:true};}
    const recent=(await client.query("select count(*)::int as n,max(created_at) as latest from broadcast_jobs where message like $1 and created_at>now()-interval '24 hours'",[prefix+'%'])).rows[0];
    if(recent.n>=5)fail(429,'檢修通知已達二十四小時五次上限，請稍後再試');if(recent.latest&&Date.now()-new Date(recent.latest).getTime()<60000)fail(429,'請間隔一分鐘再寄送新的檢修通知');
    const recipients=(await client.query(`select distinct a.id from accounts704 a join school_mailboxes m on m.account_id=a.id and m.verified left join school_notification_settings s on s.account_id=a.id where not a.disabled and coalesce(s.broadcast,true)`)).rows;
    if(!recipients.length)fail(409,'目前沒有可接收通知的已驗證信箱');
    const id=randomUUID();await client.query('insert into broadcast_jobs(id,author_id,message) values($1,$2,$3)',[id,user.id,payload]);
    await client.query("insert into school_mail_queue(id,account_id,kind,title,event_kind,source_job) select gen_random_uuid(),id,'maintenance',$2,'broadcast',$1 from accounts704 where id=any($3::uuid[])",[id,payload,recipients.map(r=>r.id)]);
    await client.query(`insert into school_mail_deliveries(queue_id,mailbox_id) select q.id,m.id from school_mail_queue q join school_mailboxes m on m.account_id=q.account_id and m.verified where q.source_job=$1 and q.kind='maintenance' on conflict do nothing`,[id]);
    const result=await summary(client,id);await client.query('commit');return {...result,reused:false};
   }catch(error){await client.query('rollback');throw error;}finally{client.release();}
  }
 };
}
