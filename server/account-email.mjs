import {randomBytes,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {digest,hash,verify} from './password.mjs';
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const invalid=()=>fail(400,'連結無效或已過期，請重新要求寄送');
const normalize=value=>typeof value==='string'?value.trim().toLowerCase():'';
const generic={ok:true,delivery:'email'};
const challengeIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const sameAccount=(first,second)=>typeof first==='string'&&typeof second==='string'&&first.replaceAll('-','').toLowerCase()===second.replaceAll('-','').toLowerCase();

export async function migrateAccountEmail(db){await db.query(`
 create table if not exists account_email_challenges704(state_hash text primary key,token_hash text not null,kind text not null,account_id uuid not null references accounts704(id) on delete cascade,mailbox_id uuid not null references school_mailboxes(id) on delete cascade,address text not null,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '30 minutes',consumed_at timestamptz);
 create index if not exists account_email_account704 on account_email_challenges704(account_id,created_at);
 create table if not exists account_email_limits704(key text primary key,window_start timestamptz not null default now(),attempts integer not null default 1);
 alter table school_mail_queue add column if not exists action_state_hash text references account_email_challenges704(state_hash) on delete set null;
 alter table school_mail_queue add column if not exists action_link text;
 alter table accounts704 add column if not exists security_epoch bigint not null default 0;
 create table if not exists account_security_codes704(id uuid primary key,account_id uuid not null references accounts704(id) on delete cascade,action text not null,payload_hash text not null,session_hash text,mailbox_id uuid references school_mailboxes(id) on delete cascade,address text,security_epoch bigint not null,code_hash text not null,attempts integer not null default 0,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '5 minutes',consumed_at timestamptz);
 alter table account_security_codes704 add column if not exists mode text not null default 'otp';
 alter table school_mail_queue add column if not exists security_code_id uuid references account_security_codes704(id) on delete set null;
 create or replace function revoke_security_codes704(target uuid) returns void language plpgsql as $$ begin
 update account_security_codes704 set consumed_at=now() where account_id=target and consumed_at is null;
 update school_mail_queue set status='cancelled',verification_code=null where account_id=target and security_code_id is not null and status='pending';
 end $$;
 create or replace function account_security_epoch704() returns trigger language plpgsql as $$ begin new.security_epoch=old.security_epoch+1;perform revoke_security_codes704(old.id);return new;end $$;
 drop trigger if exists account_security_epoch704 on accounts704;
 create trigger account_security_epoch704 before update of password_hash,disabled on accounts704 for each row when(old.password_hash is distinct from new.password_hash or old.disabled is distinct from new.disabled) execute function account_security_epoch704();
 create or replace function mailbox_security_epoch704() returns trigger language plpgsql as $$ begin if old.locked then update accounts704 set security_epoch=security_epoch+1 where id=old.account_id;perform revoke_security_codes704(old.account_id);end if;return old;end $$;
 drop trigger if exists mailbox_security_epoch704 on school_mailboxes;
 create trigger mailbox_security_epoch704 after update or delete on school_mailboxes for each row execute function mailbox_security_epoch704();
 create or replace function session_security_codes704() returns trigger language plpgsql as $$ begin
 update account_security_codes704 set consumed_at=now() where session_hash=old.token_hash and consumed_at is null;
 update school_mail_queue set status='cancelled',verification_code=null where security_code_id in(select id from account_security_codes704 where session_hash=old.token_hash) and status='pending';return old;end $$;
 drop trigger if exists session_security_codes704 on sessions704;
 create trigger session_security_codes704 after delete on sessions704 for each row execute function session_security_codes704();
 update account_email_challenges704 set consumed_at=now() where kind='PASSWORD_RESET' and consumed_at is null;
 update school_mail_queue set status='cancelled',action_link=null where status='pending' and action_state_hash in(select state_hash from account_email_challenges704 where kind='PASSWORD_RESET');
 drop trigger if exists firebase_password_change704 on accounts704;
 drop function if exists revoke_firebase_password_reset704();
 create or replace function revoke_account_password_reset704() returns trigger language plpgsql as $$ begin
 update account_email_challenges704 set consumed_at=now() where account_id=new.id and kind='PASSWORD_RESET' and consumed_at is null;
 update school_mail_queue q set status='cancelled',action_link=null,last_error='密碼已變更，安全連結已失效' where q.account_id=new.id and q.status='pending' and exists(select 1 from account_email_challenges704 c where c.state_hash=q.action_state_hash and c.kind='PASSWORD_RESET');
 return new;end $$;
 drop trigger if exists account_password_change704 on accounts704;
 create trigger account_password_change704 after update of password_hash on accounts704 for each row when(old.password_hash is distinct from new.password_hash) execute function revoke_account_password_reset704();
 `);}

export function createAccountEmail(db,{env=process.env,actionUrl='https://easonlin2013927.github.io/704-class-system/auth-action/',schedule=task=>setImmediate(task)}={}){
 const dummyCodeHash=hash(randomBytes(32).toString('hex'));
 const configured=()=>{if(!env.MAIL_GMAIL_USER||!env.MAIL_GMAIL_APP_PASSWORD)fail(503,'寄件服務尚未設定，請聯絡管理員');};
 async function transaction(action){const c=await db.connect();try{await c.query('begin');const result=await action(c);await c.query('commit');return result;}catch(error){await c.query('rollback').catch(()=>{});throw error;}finally{c.release();}}
 async function limited(key,max,seconds){const row=(await db.query(`insert into account_email_limits704(key) values($1) on conflict(key) do update set attempts=case when account_email_limits704.window_start<now()-($2::text||' seconds')::interval then 1 else account_email_limits704.attempts+1 end,window_start=case when account_email_limits704.window_start<now()-($2::text||' seconds')::interval then now() else account_email_limits704.window_start end returning attempts`,[digest(key),seconds])).rows[0];return row.attempts>max;}
 async function eligible(c,row){
  const account=(await c.query('select * from accounts704 where id=$1 for update',[row.account_id])).rows[0],box=(await c.query('select * from school_mailboxes where id=$1 and account_id=$2 for update',[row.mailbox_id,row.account_id])).rows[0];
  if(!account||account.disabled||!box||box.address!==row.address)invalid();
  if(row.kind==='PASSWORD_RESET'&&(!box.verified||(await c.query('select count(distinct account_id)::int as total from school_mailboxes where address=$1 and verified',[row.address])).rows[0].total!==1))invalid();return box;
 }
 async function queue(kind,box){return transaction(async c=>{
  // Hold the account first, matching the password-change trigger lock order.
  await c.query('select id from accounts704 where id=$1 for update',[box.account_id]);await eligible(c,{...box,mailbox_id:box.id,kind});
  const state=randomBytes(32).toString('hex'),token=randomBytes(32).toString('hex'),url=new URL(actionUrl);url.searchParams.set('mode',kind==='PASSWORD_RESET'?'resetPassword':'verifyEmail');url.searchParams.set('state',state);url.searchParams.set('oobCode',token);
  await c.query('insert into account_email_challenges704(state_hash,token_hash,kind,account_id,mailbox_id,address) values($1,$2,$3,$4,$5,$6)',[digest(state),digest(token),kind,box.account_id,box.id,box.address]);
  // Only the pending mail keeps the plaintext link; the worker clears it after
  // delivery, expiry or cancellation. The challenge stores hashes exclusively.
  await c.query("insert into school_mail_queue(id,account_id,address,kind,title,action_state_hash,action_link) values($1,$2,$3,'verification',$4,$5,$6)",[randomUUID(),box.account_id,box.address,kind==='PASSWORD_RESET'?'重設系統密碼':'驗證通知信箱',digest(state),url.href]);return {...generic};
 });}
 async function confirm(value,kind){
  if(typeof value?.state!=='string'||!/^[a-f0-9]{64}$/.test(value.state)||typeof value.oobCode!=='string'||!/^[a-f0-9]{64}$/.test(value.oobCode))invalid();
  if(kind==='PASSWORD_RESET'&&(typeof value.password!=='string'||value.password.length<8||value.password.length>256))fail(400,'新密碼須為 8 至 256 個字元');
  if(await limited('confirm:'+value.state,12,900))fail(429,'嘗試次數過多，請重新要求寄送');
  return transaction(async c=>{
   const candidate=(await c.query('select account_id from account_email_challenges704 where state_hash=$1',[digest(value.state)])).rows[0];if(!candidate)invalid();await c.query('select id from accounts704 where id=$1 for update',[candidate.account_id]);
   // The short database-only reset transaction blocks concurrent mailbox writes
   // that could otherwise make the verified address ambiguous mid-confirmation.
   if(kind==='PASSWORD_RESET')await c.query('lock table school_mailboxes in share row exclusive mode');
   const row=(await c.query('select *,expires_at>now() as active from account_email_challenges704 where state_hash=$1 for update',[digest(value.state)])).rows[0];if(!row||!row.active||row.consumed_at||row.kind!==kind||!timingSafeEqual(Buffer.from(row.token_hash,'hex'),Buffer.from(digest(value.oobCode),'hex')))invalid();
   const box=await eligible(c,row);
   if(kind==='PASSWORD_RESET'){await c.query('update accounts704 set password_hash=$2,must_change_password=false where id=$1',[row.account_id,await hash(value.password)]);await c.query('delete from sessions704 where account_id=$1',[row.account_id]);}
   else{await c.query('update school_mailboxes set verified=true where id=$1',[box.id]);await c.query('update accounts704 set must_add_email=case when not $2 and ($4>=must_add_email_since or must_add_email_since is null) then false else must_add_email end,must_change_email=case when must_change_email=$3 and must_change_email_original<>$5 then null else must_change_email end where id=$1',[row.account_id,box.locked,box.id,box.created_at,box.address]);await c.query('update account_email_challenges704 set consumed_at=now() where state_hash=$1',[row.state_hash]);}
   await c.query("update school_mail_queue set status='cancelled',action_link=null,last_error='安全連結已使用' where action_state_hash=$1 and status='pending'",[row.state_hash]);return {ok:true};
  });
 }
 const codeInvalid=(locked=false)=>{throw Object.assign(Error(locked?'嘗試次數過多，請重新寄送驗證碼':'驗證碼錯誤、過期或已使用，請重新寄送'),{status:locked?429:400,code:locked?'SECURITY_CODE_LOCKED':'SECURITY_CODE_INVALID'});};
 const payloadFor=(action,value={})=>action==='PASSWORD_CHANGE'?{new_password:value.new_password}:action==='MAILBOX_CREATE'?{address:normalize(value.address)}:action==='MAILBOX_UPDATE'?{id:typeof value.id==='string'?value.id.toLowerCase():value.id,address:normalize(value.address)}:{};
 async function primary(c,id){return (await c.query('select * from school_mailboxes where account_id=$1 and locked and verified order by created_at,id limit 1',[id])).rows[0];}
 async function issue(c,account,box,action,payload,sessionHash,id=randomUUID()){
  const previous=(await c.query("select created_at>now()-interval '60 seconds' as recent from account_security_codes704 where account_id=$1 and action=$2 order by created_at desc limit 1",[account.id,action])).rows[0];
  if(previous?.recent)fail(429,'請稍候一分鐘後再要求驗證');
  await c.query('update account_security_codes704 set consumed_at=now() where account_id=$1 and action=$2 and consumed_at is null',[account.id,action]);
  await c.query("update school_mail_queue set status='cancelled',verification_code=null where security_code_id in(select id from account_security_codes704 where account_id=$1 and action=$2) and status='pending'",[account.id,action]);
  const code=String(randomInt(1000000)).padStart(6,'0');
  const payloadHash=action==='PASSWORD_CHANGE'?await hash(JSON.stringify(payload)):digest(JSON.stringify(payload));
  const row=(await c.query('insert into account_security_codes704(id,account_id,action,payload_hash,session_hash,mailbox_id,address,security_epoch,code_hash) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning expires_at',[id,account.id,action,payloadHash,sessionHash,box?.id||null,box?.address||null,account.security_epoch,await hash(code)])).rows[0];
  if(!box){await c.query("update account_security_codes704 set mode='password' where id=$1",[id]);return {...generic,mode:'password',challengeId:id,expiresAt:row.expires_at,resendAfter:60};}
  await c.query("insert into school_mail_queue(id,account_id,address,kind,title,security_code_id,verification_code) values($1,$2,$3,'verification',$4,$5,$6)",[randomUUID(),account.id,box.address,action,id,code]);
  return {...generic,mode:'otp',primaryMailboxId:box.id,challengeId:id,expiresAt:row.expires_at,resendAfter:60,maskedAddress:box.address.replace(/^(.).*(@.*)$/,'$1***$2')};
 }
 async function requestSecurityCode(user,value,sessionHash){
  const action=value?.action;if(!['PASSWORD_CHANGE','MAILBOX_CREATE','MAILBOX_UPDATE'].includes(action))fail(400,'驗證操作無效');
  const payload=payloadFor(action,value.payload);if(action==='PASSWORD_CHANGE'&&(typeof value.payload?.current_password!=='string'||typeof payload.new_password!=='string'||payload.new_password.length<8||payload.new_password.length>256))fail(400,'新密碼須為 8 至 256 個字元');
  if(action!=='PASSWORD_CHANGE'&&(!payload.address||payload.address.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.address)))fail(400,'請輸入有效的電子郵件地址');
  return transaction(async c=>{const account=(await c.query('select * from accounts704 where id=$1 for update',[user.id])).rows[0];if(!account||account.disabled)fail(401,'登入已失效');const box=await primary(c,user.id);if(box)configured();if(!sessionHash||(await c.query('select 1 from sessions704 where account_id=$1 and token_hash=$2 and expires_at>now()',[user.id,sessionHash])).rows.length===0)fail(401,'登入已失效');return issue(c,account,box,action,payload,sessionHash);});
 }
 async function consumeSecurityCode(c,user,action,payload,value,sessionHash,consume=true){
  if(typeof value?.challengeId!=='string'||!challengeIdPattern.test(value.challengeId))codeInvalid();
  const account=(await c.query('select * from accounts704 where id=$1 for update',[user.id])).rows[0],row=(await c.query('select *,expires_at>now() as active from account_security_codes704 where id=$1 for update',[value.challengeId])).rows[0],box=await primary(c,user.id);
  if(row?.account_id===user.id&&row.attempts>=5)codeInvalid(true);
  if(!account||account.disabled||!row||!row.active||row.consumed_at||row.account_id!==user.id||row.action!==action||(action==='PASSWORD_RESET'&&row.mode!=='otp')||row.session_hash!==(sessionHash||null)||String(row.security_epoch)!==String(account.security_epoch)||(row.mode==='password'?Boolean(box):!box||box.id!==row.mailbox_id||box.address!==row.address))codeInvalid();
  const canonical=JSON.stringify(payloadFor(action,payload));
  if(action==='PASSWORD_CHANGE'?!await verify(canonical,row.payload_hash):row.payload_hash!==digest(canonical))codeInvalid();
  if(sessionHash&&(await c.query('select 1 from sessions704 where account_id=$1 and token_hash=$2 and expires_at>now()',[user.id,sessionHash])).rows.length===0)codeInvalid();
  if(row.mode==='password'){const limit=(await c.query("select attempts from account_email_limits704 where key=$1 and window_start>now()-interval '15 minutes'",[digest('password-proof:'+user.id)])).rows[0];if(limit?.attempts>=5)codeInvalid(true);}
  const correct=row.mode==='password'?typeof value.current_password==='string'&&await verify(value.current_password,account.password_hash):typeof value.code==='string'&&/^\d{6}$/.test(value.code)&&await verify(value.code,row.code_hash);
  if(!correct){if(row.mode==='password')await c.query("insert into account_email_limits704(key) values($1) on conflict(key) do update set attempts=case when account_email_limits704.window_start<now()-interval '15 minutes' then 1 else account_email_limits704.attempts+1 end,window_start=case when account_email_limits704.window_start<now()-interval '15 minutes' then now() else account_email_limits704.window_start end",[digest('password-proof:'+user.id)]);await c.query('update account_security_codes704 set attempts=attempts+1 where id=$1',[row.id]);return false;}
  if(consume){await c.query('update account_security_codes704 set consumed_at=now() where id=$1',[row.id]);await c.query("update school_mail_queue set status='cancelled',verification_code=null where security_code_id=$1 and status='pending'",[row.id]);}return true;
 }
 async function requestCodeReset(value){
  configured();const challengeId=randomUUID(),result={...generic,mode:'otp',challengeId,expiresAt:new Date(Date.now()+300000).toISOString(),resendAfter:60,maskedAddress:'主要信箱'},accountName=normalize(value?.account),portal=value?.portal;
  const blocked=await limited('reset-global',1000,900)||await limited('reset-account:'+accountName,5,900)||await limited('reset-code:'+accountName,1,60);
  if(!blocked&&accountName&&accountName.length<=254&&['student','teacher','assistant','admin'].includes(portal))schedule(async()=>{try{await transaction(async c=>{const account=(await c.query("select * from accounts704 where lower(email)=$1 and not disabled and (role=$2 or ($2='teacher' and role='assistant')) for update",[accountName,portal])).rows[0];if(!account)return;const box=await primary(c,account.id);if(box)await issue(c,account,box,'PASSWORD_RESET',{},null,challengeId);});}catch{console.warn('Account password reset queue unavailable');}});
  return result;
 }
 async function verifyCodeReset(value){
  if(typeof value?.challengeId!=='string'||!challengeIdPattern.test(value.challengeId))codeInvalid();
  if(await limited('reset-confirm-global',1000,900))codeInvalid(true);
  const result=await transaction(async c=>{const row=(await c.query('select account_id from account_security_codes704 where id=$1',[value.challengeId])).rows[0];if(!row){await verify(typeof value.code==='string'?value.code:'',await dummyCodeHash);codeInvalid();}return consumeSecurityCode(c,{id:row.account_id},'PASSWORD_RESET',{},value,null,false);});if(!result)codeInvalid();return {ok:true};
 }
 async function confirmCodeReset(value){
  if(typeof value?.password!=='string'||value.password.length<8||value.password.length>256)fail(400,'新密碼須為 8 至 256 個字元');
  if(typeof value.challengeId!=='string'||!challengeIdPattern.test(value.challengeId))codeInvalid();
  if(await limited('reset-confirm-global',1000,900))codeInvalid(true);
  const nextHash=await hash(value.password);
  const result=await transaction(async c=>{const row=(await c.query('select account_id from account_security_codes704 where id=$1',[value.challengeId])).rows[0];if(!row){await verify(typeof value.code==='string'?value.code:'',await dummyCodeHash);codeInvalid();}if(!await consumeSecurityCode(c,{id:row.account_id},'PASSWORD_RESET',{},value,null))return false;await c.query('update accounts704 set password_hash=$2,must_change_password=false where id=$1',[row.account_id,nextHash]);await c.query('delete from sessions704 where account_id=$1',[row.account_id]);return true;});if(!result)codeInvalid();return {ok:true};
 }
 return {
  async requestVerification(user,id){configured();if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))fail(400,'信箱格式錯誤');const box=(await db.query('select m.* from school_mailboxes m join accounts704 a on a.id=m.account_id where m.id=$1 and m.account_id=$2 and not a.disabled',[id,user.id])).rows[0];if(!box)fail(404,'找不到信箱');if(await limited('verify:'+user.id,1,60))fail(429,'請稍候一分鐘後再要求驗證');return queue('VERIFY_EMAIL',box);},
  requestReset:requestCodeReset,requestSecurityCode,consumeSecurityCode,verifyCodeReset,confirmCodeReset,
  async securityMutation(user,action,payload,value,sessionHash,operation){const result=await transaction(async c=>{if(!await consumeSecurityCode(c,user,action,payload,value,sessionHash))return {invalid:true};return {value:await operation(c)};});if(result.invalid)codeInvalid();return result.value;},
  async confirmReset(){invalid();},confirmVerification:value=>confirm(value,'VERIFY_EMAIL')
 };
}
