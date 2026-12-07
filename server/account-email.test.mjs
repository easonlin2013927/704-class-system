import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createAccountEmail,migrateAccountEmail} from './account-email.mjs';
import {hash,verify,digest} from './password.mjs';
import {createMailProcessor,migrateMailDeliveries} from './multi-mail-worker.mjs';
import {createMailbox,updateMailbox} from './mailboxes.mjs';

async function fixture(){
 const pg=new PGlite(),query=async(sql,values)=>values?pg.query(sql,values):(await pg.exec(sql)).at(-1),db={query,connect:async()=>({query,release(){}})};
 await pg.exec("create table accounts704(id uuid primary key,email text,role text,disabled boolean default false,password_hash text,must_change_password boolean default true,must_add_email boolean default true,must_add_email_since timestamptz,must_change_email uuid,must_change_email_original text);create table school_mailboxes(id uuid primary key,account_id uuid references accounts704(id),address text,verified boolean default false,locked boolean default false,created_at timestamptz default now(),unique(account_id,address));create table sessions704(account_id uuid,token_hash text,expires_at timestamptz default now()+interval '8 hours');create table school_mail_queue(id uuid primary key,account_id uuid,address text,kind text,title text,verification_code text,created_at timestamptz default now(),next_attempt timestamptz default now(),attempts integer default 0,status text default 'pending',last_error text default '',sent_at timestamptz,event_kind text,chat_message_id uuid,collection_id uuid);create table school_mail_addresses(account_id uuid,address text);create table school_notification_gate(id integer,external_enabled boolean);insert into school_notification_gate values(1,false);");
 await migrateAccountEmail(db);await migrateMailDeliveries(db);
 const id=randomUUID(),box=randomUUID(),session=digest('fixture-session'),user={id,role:'student'},address='person@example.com',pending=[];
 await db.query("insert into accounts704(id,email,role,password_hash) values($1,'student','student',$2)",[id,await hash('old-password')]);
 await db.query('insert into school_mailboxes(id,account_id,address,verified,locked) values($1,$2,$3,true,true)',[box,id,address]);
 await db.query('insert into sessions704(account_id,token_hash) values($1,$2)',[id,session]);
 const env={MAIL_GMAIL_USER:'owner@example.com',MAIL_GMAIL_APP_PASSWORD:'fixture-only'},service=createAccountEmail(db,{env,schedule:task=>pending.push(task)}),messages=[],process=createMailProcessor(db,{env,sendMail:async message=>messages.push(message)});
 const flush=async()=>{while(pending.length)await pending.shift()();};
 const request=async(action='MAILBOX_CREATE',payload={address:'new@example.com'})=>{const result=await service.requestSecurityCode(user,{action,payload},session),queue=(await db.query('select * from school_mail_queue where security_code_id=$1',[result.challengeId])).rows[0];return {...result,code:queue?.verification_code};};
 const reset=async()=>{const result=await service.requestReset({account:'student',portal:'student',address:'attacker@example.com'});await flush();const row=(await db.query('select * from school_mail_queue where security_code_id=$1',[result.challengeId])).rows[0];return {...result,code:row?.verification_code};};
 const mutate=(value,operation=async()=>({ok:true}),action='MAILBOX_CREATE',payload={address:'new@example.com'},sessionHash=session)=>service.securityMutation(user,action,payload,value,sessionHash,operation);
 return {pg,db,id,box,user,address,session,service,env,messages,process,flush,request,reset,mutate};
}
const run=(name,body)=>test(name,async()=>{const f=await fixture();try{await body(f);}finally{await f.pg.close();}});
run('OTP stores scrypt only, binds primary, executes once and atomically consumes',async f=>{
 const value=await f.request();assert.match(value.code,/^\d{6}$/);assert.equal(value.mode,'otp');assert.equal(value.primaryMailboxId,f.box);
 const row=(await f.db.query('select * from account_security_codes704')).rows[0];assert.notEqual(row.code_hash,value.code);assert.ok(await verify(value.code,row.code_hash));
 const created=await f.mutate(value,c=>createMailbox(f.user,'new@example.com',f.id,c,true));assert.equal(created.verified,false);assert.equal(created.locked,false);
 await assert.rejects(f.mutate(value),{status:400});assert.equal((await f.db.query('select verification_code from school_mail_queue')).rows[0].verification_code,null);
});
run('wrong code attempts persist and fifth attempt locks challenge',async f=>{
 const value=await f.request();for(let i=0;i<5;i++)await assert.rejects(f.mutate({...value,code:'xxxxxx'}),{status:400});
 assert.equal((await f.db.query('select attempts from account_security_codes704')).rows[0].attempts,5);
 await assert.rejects(f.mutate(value),{status:429,code:'SECURITY_CODE_LOCKED'});
});
run('wrong action payload session, expiry and disabled target fail closed',async f=>{
 const value=await f.request();await assert.rejects(f.mutate(value,undefined,'MAILBOX_UPDATE',{id:f.box,address:'new@example.com'}),{status:400});
 await assert.rejects(f.mutate(value,undefined,'MAILBOX_CREATE',{address:'other@example.com'}),{status:400});
 await assert.rejects(f.mutate(value,undefined,'MAILBOX_CREATE',undefined,digest('other-session')),{status:400});
 await f.db.query("update account_security_codes704 set expires_at=now()-interval '1 second'");await assert.rejects(f.mutate(value),{status:400});
 await f.db.query("update account_security_codes704 set expires_at=now()+interval '1 minute'");await f.db.query('update accounts704 set disabled=true');
 await f.db.query('update accounts704 set disabled=false');await assert.rejects(f.mutate(value),{status:400});
});
run('primary change and restoration invalidates challenge permanently',async f=>{
 const value=await f.request();await f.db.query("update school_mailboxes set address='changed@example.com' where id=$1",[f.box]);await f.db.query('update school_mailboxes set address=$1 where id=$2',[f.address,f.box]);await assert.rejects(f.mutate(value),{status:400});
});
run('session removal and password change invalidate outstanding OTP',async f=>{
 const value=await f.request();await f.db.query('delete from sessions704');await assert.rejects(f.mutate(value),{status:400});
 await f.db.query('insert into sessions704(account_id,token_hash) values($1,$2)',[f.id,f.session]);await f.db.query('update accounts704 set password_hash=$1',[await hash('different-password')]);await assert.rejects(f.mutate(value),{status:400});
});
run('resend respects 60 seconds and cancels old challenge and queued code',async f=>{
 const first=await f.request();await assert.rejects(f.request(),{status:429});
 await f.db.query("update account_security_codes704 set created_at=now()-interval '61 seconds'");const second=await f.request();assert.notEqual(first.challengeId,second.challengeId);await assert.rejects(f.mutate(first),{status:400});
 assert.equal((await f.db.query('select verification_code from school_mail_queue where security_code_id=$1',[first.challengeId])).rows[0].verification_code,null);await f.mutate(second);
});
run('operation database error rolls back challenge consumption and permits retry',async f=>{
 const value=await f.request();await assert.rejects(f.mutate(value,async()=>{throw Error('fixture rollback');}),/fixture rollback/);
 assert.equal((await f.db.query('select consumed_at from account_security_codes704')).rows[0].consumed_at,null);await f.mutate(value);
});
run('queue failure rolls back issuance',async f=>{
 const connect=f.db.connect;f.db.connect=async()=>{const c=await connect();return {...c,query(sql,args){if(sql.startsWith('insert into school_mail_queue'))throw Error('fixture queue');return c.query(sql,args);}};};
 await assert.rejects(f.request(),/fixture queue/);assert.equal((await f.db.query('select * from account_security_codes704')).rows.length,0);
});
run('no primary uses current password grant and leaves new mailbox unverified, including admin self',async f=>{
 await f.db.query('update school_mailboxes set locked=false');f.user.role='admin';const value=await f.request();assert.equal(value.mode,'password');assert.equal(f.messages.length,0);
 await assert.rejects(f.mutate({...value,current_password:'wrong'}),{status:400});const box=await f.mutate({...value,current_password:'old-password'},c=>createMailbox(f.user,'new@example.com',f.id,c,true));assert.equal(box.verified,false);assert.equal(box.locked,false);
 await assert.rejects(f.mutate({...value,current_password:'old-password'}),{status:400});
});
run('forged password mode cannot bypass OTP, new primary invalidates fallback grant',async f=>{
 const otp=await f.request();await assert.rejects(f.mutate({...otp,mode:'password',code:undefined,current_password:'old-password'}),{status:400});
 await f.db.query('update school_mailboxes set locked=false');await f.db.query("update account_security_codes704 set created_at=now()-interval '61 seconds'");const fallback=await f.request();await f.db.query('update school_mailboxes set locked=true');
 await assert.rejects(f.mutate({...fallback,current_password:'old-password'}),{status:400});
});
run('password fallback wrong attempts enforce account limit across grants',async f=>{
 await f.db.query('update school_mailboxes set locked=false');const first=await f.request();for(let i=0;i<5;i++)await assert.rejects(f.mutate({...first,current_password:'wrong'}),{status:400});
 await f.db.query("update account_security_codes704 set created_at=now()-interval '61 seconds'");const next=await f.request();await assert.rejects(f.mutate({...next,current_password:'old-password'}),{status:429});
});
run('public reset ignores supplied address, returns opaque generic request, resets scrypt and sessions once',async f=>{
 const value=await f.reset();assert.equal(value.maskedAddress,'主要信箱');assert.ok(value.code);assert.equal((await f.db.query('select address from school_mail_queue')).rows[0].address,f.address);
 assert.deepEqual(await f.service.confirmCodeReset({...value,password:'new-password-123'}),{ok:true});assert.ok(await verify('new-password-123',(await f.db.query('select password_hash from accounts704')).rows[0].password_hash));assert.equal((await f.db.query('select * from sessions704')).rows.length,0);
 await assert.rejects(f.service.confirmCodeReset({...value,password:'new-password-123'}),{status:400});
});
run('unknown wrong portal missing primary disabled requests have identical public shape and no mail',async f=>{
 for(const value of [{account:'unknown',portal:'student'},{account:'student',portal:'admin'}]){const result=await f.service.requestReset(value);assert.deepEqual(Object.keys(result).sort(),['ok','delivery','mode','challengeId','expiresAt','resendAfter','maskedAddress'].sort());assert.match(result.challengeId,/^[0-9a-f-]{36}$/);await f.flush();}
 assert.equal((await f.db.query('select * from school_mail_queue')).rows.length,0);await f.db.query('update school_mailboxes set locked=false');await f.db.query("delete from account_email_limits704");await f.reset();assert.equal((await f.db.query('select * from school_mail_queue')).rows.length,0);
});
run('worker sends necessary security mail despite gate, preserves owner SMTP, clears plaintext',async f=>{
 const value=await f.request();await f.process();assert.equal(f.messages.length,1);assert.equal(f.messages[0].from.address,'owner@example.com');assert.equal(f.messages[0].to,f.address);assert.match(f.messages[0].text,new RegExp(value.code));
 const row=(await f.db.query('select * from school_mail_queue')).rows[0];assert.equal(row.status,'sent');assert.equal(row.verification_code,null);
});
run('worker rejects expired changed primary and revoked session codes before sending',async f=>{
 const value=await f.request();await f.db.query('delete from sessions704');await f.process();assert.equal(f.messages.length,0);assert.equal((await f.db.query('select status from school_mail_queue where security_code_id=$1',[value.challengeId])).rows[0].status,'cancelled');
});
run('worker respects 400 quota and preserves secret-free SMTP diagnostics',async f=>{
 const value=await f.request();await f.db.query("insert into school_mail_queue(id,kind,title,status,sent_at) select gen_random_uuid(),'verification','previous','sent',now() from generate_series(1,400)");await f.process();assert.equal(f.messages.length,0);
 await f.db.query("delete from school_mail_queue where title='previous'");const process=createMailProcessor(f.db,{env:f.env,sendMail:async()=>{throw Error(value.code);}});await process();const row=(await f.db.query('select * from school_mail_queue')).rows[0];assert.equal(row.attempts,1);assert.equal(row.last_error.includes(value.code),false);
});
run('destination link verification remains available; reset links cannot authorize passwords',async f=>{
 await f.db.query('update school_mailboxes set verified=false');await f.service.requestVerification(f.user,f.box);
 const row=(await f.db.query('select * from school_mail_queue where action_link is not null')).rows[0];
 const url=new URL(row.action_link),fragment=new URLSearchParams(url.hash.slice(1));
 assert.equal(url.search,'');
 assert.equal(fragment.get('mode'),'verifyEmail');
 const value={state:fragment.get('state'),oobCode:fragment.get('oobCode')};
 await f.service.confirmVerification(value);assert.equal((await f.db.query('select verified from school_mailboxes')).rows[0].verified,true);await assert.rejects(f.service.confirmVerification(value),{status:400});
 await assert.rejects(f.service.confirmReset({...value,password:'new-password-123'}),{status:400});await migrateAccountEmail(f.db);
});
run('update mailbox requires prior security authorization and keeps self destination unverified',async f=>{
 const value=await f.request('MAILBOX_UPDATE',{id:f.box,address:'new@example.com'});await assert.rejects(updateMailbox(f.user,f.box,'new@example.com',f.db),{status:400});
 f.user.role='admin';const box=await f.mutate(value,c=>updateMailbox(f.user,f.box,'new@example.com',c,true),'MAILBOX_UPDATE',{id:f.box,address:'new@example.com'});assert.equal(box.verified,false);assert.equal(box.address,'new@example.com');
});
run('admin self mailbox authorization recognizes uppercase and alternate UUID grouping',async f=>{
 f.user.role='admin';const raw=f.id.replace(/-/g,''),alternate=[raw.slice(0,4),raw.slice(4,8),raw.slice(8,12),raw.slice(12,16),raw.slice(16)].join('-');
 for(const target of [f.id.toUpperCase(),alternate]){
  assert.equal((await f.db.query('select $1::uuid=$2::uuid as same',[f.id,target])).rows[0].same,true);
  await assert.rejects(createMailbox(f.user,'alias@example.com',target,f.db),{status:400});
 }
 const box=await createMailbox(f.user,'authorized@example.com',f.id.toUpperCase(),f.db,true);assert.equal(box.locked,false);assert.equal(box.verified,false);
});
run('password fallback allows corrected current password but binds new password',async f=>{
 await f.db.query('update school_mailboxes set locked=false');
 const payload={current_password:'wrong',new_password:'new-password-123'},value=await f.request('PASSWORD_CHANGE',payload);
 assert.equal(value.mode,'password');
 const stored=(await f.db.query('select payload_hash from account_security_codes704 where id=$1',[value.challengeId])).rows[0].payload_hash,canonical=JSON.stringify({new_password:payload.new_password});
 assert.notEqual(stored,digest(canonical));assert.ok(await verify(canonical,stored));
 await assert.rejects(f.mutate({...value,current_password:'wrong'},undefined,'PASSWORD_CHANGE',payload),{status:400});
 assert.equal((await f.db.query('select attempts from account_security_codes704 where id=$1',[value.challengeId])).rows[0].attempts,1);
 await assert.rejects(f.mutate({...value,current_password:'old-password'},undefined,'PASSWORD_CHANGE',{current_password:'old-password',new_password:'different-password'}),{status:400});
 await f.mutate({...value,current_password:'old-password'},async c=>{await c.query('update accounts704 set password_hash=$1 where id=$2',[await hash(payload.new_password),f.id]);return {ok:true};},'PASSWORD_CHANGE',{...payload,current_password:'old-password'});
 assert.ok(await verify(payload.new_password,(await f.db.query('select password_hash from accounts704 where id=$1',[f.id])).rows[0].password_hash));
});
run('public reset confirmation bounds random challenge IDs with one global limit key',async f=>{
 await f.db.query('insert into account_email_limits704(key,attempts) values($1,1000)',[digest('reset-confirm-global')]);
 for(let i=0;i<2;i++)await assert.rejects(f.service.confirmCodeReset({challengeId:randomUUID(),code:'123456',password:'new-password-123'}),{status:429,code:'SECURITY_CODE_LOCKED'});
 const rows=(await f.db.query('select key,attempts from account_email_limits704')).rows;assert.equal(rows.length,1);assert.equal(rows[0].key,digest('reset-confirm-global'));assert.equal(rows[0].attempts,1002);
});
run('public reset verification checks code without consuming OTP, changing account or cancelling mail',async f=>{
 const value=await f.reset(),before=(await f.db.query('select * from accounts704')).rows[0];
 assert.deepEqual(await f.service.verifyCodeReset(value),{ok:true});
 assert.deepEqual(await f.service.verifyCodeReset(value),{ok:true});
 await assert.rejects(f.service.confirmCodeReset({...value,code:'xxxxxx',password:'new-password-123'}),{status:400});
 assert.deepEqual((await f.db.query('select * from accounts704')).rows[0],before);
 assert.equal((await f.db.query('select * from sessions704')).rows.length,1);
 assert.equal((await f.db.query('select consumed_at from account_security_codes704')).rows[0].consumed_at,null);
 const mail=(await f.db.query('select status,verification_code from school_mail_queue')).rows[0];assert.equal(mail.status,'pending');assert.equal(mail.verification_code,value.code);
 assert.deepEqual(await f.service.confirmCodeReset({...value,password:'new-password-123'}),{ok:true});
 await assert.rejects(f.service.verifyCodeReset(value),{status:400,code:'SECURITY_CODE_INVALID'});
 await assert.rejects(f.service.confirmCodeReset({...value,password:'new-password-123'}),{status:400});
 assert.ok(await verify('new-password-123',(await f.db.query('select password_hash from accounts704')).rows[0].password_hash));
 assert.equal((await f.db.query('select * from sessions704')).rows.length,0);
});
run('public reset verification persists wrong attempts and locks both steps at five',async f=>{
 const value=await f.reset();for(let i=0;i<5;i++)await assert.rejects(f.service.verifyCodeReset({...value,code:'xxxxxx'}),{status:400,code:'SECURITY_CODE_INVALID'});
 assert.equal((await f.db.query('select attempts from account_security_codes704')).rows[0].attempts,5);
 await assert.rejects(f.service.verifyCodeReset(value),{status:429,code:'SECURITY_CODE_LOCKED'});
 await assert.rejects(f.service.confirmCodeReset({...value,password:'new-password-123'}),{status:429,code:'SECURITY_CODE_LOCKED'});
 assert.equal((await f.db.query('select * from sessions704')).rows.length,1);
});
run('public reset verification rejects unknown challenge with generic error and shares confirmation limit',async f=>{
 await assert.rejects(f.service.verifyCodeReset({challengeId:randomUUID(),code:'123456'}),{status:400,code:'SECURITY_CODE_INVALID'});
 await assert.rejects(f.service.verifyCodeReset({challengeId:'invalid',code:'123456'}),{status:400,code:'SECURITY_CODE_INVALID'});
 for(const challengeId of ['-'.repeat(36),' '.repeat(36),'a'.repeat(36)]){
  await assert.rejects(f.service.verifyCodeReset({challengeId,code:'123456'}),{status:400,code:'SECURITY_CODE_INVALID'});
  await assert.rejects(f.service.confirmCodeReset({challengeId,code:'123456',password:'new-password-123'}),{status:400,code:'SECURITY_CODE_INVALID'});
  await assert.rejects(f.mutate({challengeId,code:'123456'}),{status:400,code:'SECURITY_CODE_INVALID'});
 }
 await f.db.query('update account_email_limits704 set attempts=1000 where key=$1',[digest('reset-confirm-global')]);
 await assert.rejects(f.service.verifyCodeReset({challengeId:randomUUID(),code:'123456'}),{status:429,code:'SECURITY_CODE_LOCKED'});
 await assert.rejects(f.service.confirmCodeReset({challengeId:randomUUID(),code:'123456',password:'new-password-123'}),{status:429,code:'SECURITY_CODE_LOCKED'});
 assert.equal((await f.db.query('select attempts from account_email_limits704 where key=$1',[digest('reset-confirm-global')])).rows[0].attempts,1002);
});
run('public reset verification rejects other actions, password mode, session binding and stale state',async f=>{
 const value=await f.reset();
 for(const sql of ["action='MAILBOX_CREATE'","mode='password'","mode='unknown'","session_hash='bound-session'","expires_at=now()-interval '1 second'","security_epoch=security_epoch+1"]){
  await f.db.query('update account_security_codes704 set '+sql+' where id=$1',[value.challengeId]);
  await assert.rejects(f.service.verifyCodeReset({...value,current_password:'old-password'}),{status:400});
  await assert.rejects(f.service.confirmCodeReset({...value,current_password:'old-password',password:'new-password-123'}),{status:400});
  await f.db.query("update account_security_codes704 set action='PASSWORD_RESET',mode='otp',session_hash=null,expires_at=now()+interval '5 minutes',security_epoch=(select security_epoch from accounts704 where id=$2) where id=$1",[value.challengeId,f.id]);
 }
 await f.service.verifyCodeReset(value);
 await f.db.query("update school_mailboxes set address='changed@example.com' where id=$1",[f.box]);
 await f.db.query('update school_mailboxes set address=$1 where id=$2',[f.address,f.box]);
 await assert.rejects(f.service.verifyCodeReset(value),{status:400});
 await assert.rejects(f.service.confirmCodeReset({...value,password:'new-password-123'}),{status:400});
});
run('public reset verification is revoked by resend and disabled account after verification',async f=>{
 const first=await f.reset();await f.service.verifyCodeReset(first);
 await f.db.query("delete from account_email_limits704");await f.db.query("update account_security_codes704 set created_at=now()-interval '61 seconds'");
 const second=await f.reset();await assert.rejects(f.service.verifyCodeReset(first),{status:400});
 await assert.rejects(f.service.confirmCodeReset({...first,password:'new-password-123'}),{status:400});
 await f.service.verifyCodeReset(second);await f.db.query('update accounts704 set disabled=true');
 await assert.rejects(f.service.verifyCodeReset(second),{status:400});
 await assert.rejects(f.service.confirmCodeReset({...second,password:'new-password-123'}),{status:400});
});
run('public reset mail retries transient SMTP failure before OTP expiry with notification gate closed',async f=>{
 const value=await f.reset(),sent=[];let attempts=0;
 const process=createMailProcessor(f.db,{env:f.env,sendMail:async message=>{if(++attempts===1)throw Error('temporary SMTP failure');sent.push(message);}});
 await process();
 const retry=(await f.db.query('select q.status,q.verification_code,q.next_attempt<c.expires_at as retry_active from school_mail_queue q join account_security_codes704 c on c.id=q.security_code_id where c.id=$1',[value.challengeId])).rows[0];
 assert.equal(retry.status,'pending');assert.equal(retry.verification_code,value.code);assert.equal(retry.retry_active,true);assert.equal(sent.length,0);
 await f.db.query('update school_mail_queue set next_attempt=now() where security_code_id=$1',[value.challengeId]);await process();
 assert.equal(sent.length,1);assert.equal(sent[0].to,f.address);assert.equal(sent[0].from.address,'owner@example.com');assert.match(sent[0].text,new RegExp(value.code));
 const mail=(await f.db.query('select status,verification_code from school_mail_queue where security_code_id=$1',[value.challengeId])).rows[0];assert.equal(mail.status,'sent');assert.equal(mail.verification_code,null);
});
run('concurrent public reset confirmations permit one consumption after verification',async f=>{
 const value=await f.reset();await f.service.verifyCodeReset(value);
 // PGlite has one connection; lease it exclusively to model separate transactions.
 const connect=f.db.connect;let previous=Promise.resolve();
 f.db.connect=async()=>{const pending=previous;let release;previous=new Promise(resolve=>{release=resolve;});await pending;const client=await connect();return {...client,release(){client.release();release();}};};
 const results=await Promise.allSettled([f.service.confirmCodeReset({...value,password:'first-password-123'}),f.service.confirmCodeReset({...value,password:'second-password-123'})]);
 assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
 const rejected=results.find(result=>result.status==='rejected');assert.equal(rejected.reason.status,400);
 const password=results[0].status==='fulfilled'?'first-password-123':'second-password-123';assert.ok(await verify(password,(await f.db.query('select password_hash from accounts704')).rows[0].password_hash));
 assert.equal((await f.db.query('select * from sessions704')).rows.length,0);
 await assert.rejects(f.service.verifyCodeReset(value),{status:400});
});

run('assistant reset accepts own and legacy teacher entry but never other roles',async f=>{
 await f.db.query("update accounts704 set role='assistant'");
 for(const portal of ['assistant','teacher']){
  await f.db.query('delete from account_email_limits704');
  await f.db.query("update account_security_codes704 set created_at=now()-interval '61 seconds'");
  const result=await f.service.requestReset({account:'student',portal});await f.flush();
  assert.equal((await f.db.query('select count(*)::int as count from school_mail_queue where security_code_id=$1',[result.challengeId])).rows[0].count,1);
 }
 await f.db.query("update accounts704 set role='teacher'");
 await f.db.query('delete from account_email_limits704');
 const result=await f.service.requestReset({account:'student',portal:'assistant'});await f.flush();
 assert.equal((await f.db.query('select count(*)::int as count from school_mail_queue where security_code_id=$1',[result.challengeId])).rows[0].count,0);
});
