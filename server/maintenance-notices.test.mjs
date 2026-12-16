import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createMaintenanceNotices,maintenancePayload} from './maintenance-notices.mjs';
import {buildMail} from './mail-template.mjs';
import {prepareClassMail} from './classroom.mjs';
test('maintenance emails queue only eligible verified mailboxes, reuse the same notice and enforce admin and notification gates',async()=>{
 const pg=new PGlite(),db={query:(...args)=>pg.query(...args),connect:async()=>({query:(...args)=>pg.query(...args),release(){}})};
 try{
  await pg.exec(`create table accounts704(id uuid primary key,role text,disabled boolean default false);
  create table school_mailboxes(id uuid primary key,account_id uuid references accounts704(id),verified boolean,created_at timestamptz default now());
  create table school_notification_settings(account_id uuid primary key,broadcast boolean);
  create table school_notification_gate(id int primary key,external_enabled boolean);
  insert into school_notification_gate values(1,true);
  create table system_maintenance704(id int primary key,enabled boolean,updated_at timestamptz default now());insert into system_maintenance704 values(1,true,now());
  create table broadcast_jobs(id uuid primary key,author_id uuid,message text,created_at timestamptz default now());
  create table school_mail_queue(id uuid primary key,account_id uuid,kind text,title text,event_kind text,source_job uuid,created_at timestamptz default now());
  create table school_mail_deliveries(queue_id uuid,mailbox_id uuid,status text default 'pending',attempts int default 0,primary key(queue_id,mailbox_id));`);
  const admin={id:randomUUID(),role:'admin'},student=randomUUID(),optout=randomUUID(),disabled=randomUUID();
  for(const [id,role,off] of [[admin.id,'admin',false],[student,'student',false],[optout,'teacher',false],[disabled,'student',true]]){await db.query('insert into accounts704 values($1,$2,$3)',[id,role,off]);await db.query('insert into school_mailboxes(id,account_id,verified) values($1,$2,true)',[randomUUID(),id]);}
  await db.query('insert into school_mailboxes(id,account_id,verified) values($1,$2,false)',[randomUUID(),student]);await db.query('insert into school_notification_settings values($1,false)',[optout]);
  const service=createMaintenanceNotices(db,{env:{MAIL_GMAIL_USER:'fixture@gmail.com',MAIL_GMAIL_APP_PASSWORD:'fixture-only'}});
  await assert.rejects(service.create({id:student,role:'student',permissions:{site_settings:true}}),error=>error.status===403);
  const first=await service.create(admin,null);assert.equal(first.accounts,2);assert.equal(first.mailboxes,2);assert.equal(first.pending,2);assert.equal(first.reused,false);
  const second=await service.create(admin,null);assert.equal(second.id,first.id);assert.equal(second.reused,true);assert.equal((await db.query('select count(*)::int as n from school_mail_queue')).rows[0].n,2);
  const row=(await db.query('select * from school_mail_queue limit 1')).rows[0],mail=buildMail(row);assert.match(mail.subject,/系統檢修通知/);assert.match(mail.text,/目前系統檢修中/);
  assert.ok(await prepareClassMail(db,row));
  await db.query('insert into school_notification_settings values($1,false)',[row.account_id]);assert.equal(await prepareClassMail(db,row),null);
  await db.query('delete from school_notification_settings where account_id=$1',[row.account_id]);
  await db.query('update system_maintenance704 set enabled=false');assert.equal(await prepareClassMail(db,row),null);
  await db.query('update system_maintenance704 set enabled=true');
  await db.query("update school_mail_deliveries set status='sent' where mailbox_id=(select id from school_mailboxes where account_id=$1)",[admin.id]);assert.equal((await service.status(admin)).latest.sent,1);
  await db.query('update school_notification_gate set external_enabled=false');await assert.rejects(service.create(admin,null),error=>error.status===409&&/關閉/.test(error.message));
  await assert.rejects(createMaintenanceNotices(db,{env:{}}).create(admin,null),error=>error.status===409&&/尚未設定/.test(error.message));
 }finally{await pg.close();}
});
test('scheduled maintenance messages use Taipei dates, escape content and fall back to active manual maintenance after a schedule expires',()=>{
 const now=Date.now(),schedule={enabled:true,startsAt:new Date(now+60000).toISOString(),endsAt:new Date(now+3600000).toISOString(),reason:'更新 <script>測試</script>'};
 const payload=maintenancePayload(schedule,{enabled:false},now),mail=buildMail({kind:'maintenance',title:JSON.stringify(payload)});assert.match(mail.text,/開始時間（台北）/);assert.match(mail.html,/&lt;script&gt;/);assert.doesNotMatch(mail.html,/<script>/);
 assert.equal(maintenancePayload({...schedule,endsAt:new Date(now-1).toISOString()},{enabled:true,updated_at:new Date(now)},now).mode,'manual');
 assert.throws(()=>maintenancePayload(null,{enabled:false},now));
});
