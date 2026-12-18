import test from 'node:test';
import assert from 'node:assert/strict';
import {mailSettings} from './mail-provider.mjs';
import {createMailProcessor} from './multi-mail-worker.mjs';
const inbox='704-class-sys-notify@agentmail.to';
test('AgentMail uses its own inbox, key and implicit TLS without Gmail fallback',()=>{
 const env={MAIL_PROVIDER:'agentmail',AGENTMAIL_INBOX_ID:inbox,AGENTMAIL_API_KEY:'fixture-key',MAIL_GMAIL_USER:'old@gmail.com',MAIL_GMAIL_APP_PASSWORD:'old-secret'};
 const settings=mailSettings(env);assert.equal(settings.available,true);assert.equal(settings.user,inbox);assert.equal(settings.password,'fixture-key');assert.equal(settings.host,'smtp.agentmail.to');assert.equal(settings.secure,true);assert.equal(settings.port,465);assert.equal(settings.dailyLimit,75);
 assert.equal(mailSettings({...env,AGENTMAIL_API_KEY:''}).available,false);
 assert.equal(mailSettings({...env,MAIL_PROVIDER:'unknown'}).available,false);
 assert.equal(mailSettings({...env,MAIL_DELIVERY_DISABLED:'true'}).available,false);
 assert.equal(mailSettings({...env,AGENTMAIL_INBOX_ID:inbox+'\r\nBcc:x@example.com'}).available,false);
 assert.equal(mailSettings({...env,AGENTMAIL_API_KEY:'key\r\n'}).available,false);
 assert.equal(mailSettings({...env,MAIL_DAILY_LIMIT:'90'}).dailyLimit,90);
 assert.equal(mailSettings({...env,MAIL_DAILY_LIMIT:'900'}).dailyLimit,75);
});
test('monitor credentials stay separate and existing Gmail installations retain their settings',()=>{
 const env={MAIL_PROVIDER:'agentmail',AGENTMAIL_INBOX_ID:inbox,AGENTMAIL_API_KEY:'api-only',MONITOR_MAIL_PROVIDER:'agentmail',MONITOR_AGENTMAIL_INBOX_ID:inbox,MONITOR_AGENTMAIL_API_KEY:'monitor-only'};
 assert.equal(mailSettings(env,true).password,'monitor-only');
 assert.equal(mailSettings({...env,MONITOR_AGENTMAIL_API_KEY:''},true).available,false);
 const gmail=mailSettings({MAIL_GMAIL_USER:'old@gmail.com',MAIL_GMAIL_APP_PASSWORD:'fixture'});assert.equal(gmail.available,true);assert.equal(gmail.host,'smtp.gmail.com');assert.equal(gmail.dailyLimit,400);
});
test('the actual mail processor sends verification through AgentMail even with notifications off, honors its quota and never falls back to Gmail',async()=>{
 let sent=0,total=0,queries=0,marked=false;
 const env={MAIL_PROVIDER:'agentmail',AGENTMAIL_INBOX_ID:inbox,AGENTMAIL_API_KEY:'fixture-only-key'};
 const db={query:async(sql)=>{queries++;
  if(sql.includes('select external_enabled'))return {rows:[{external_enabled:false}]};
  if(sql.includes('as total'))return {rows:[{total}]};
  if(sql.startsWith('select q.id,q.address,q.verification_code'))return {rows:[{id:'fixture-verification',address:'recipient@example.com',verification_code:'123456',kind:'verification'}]};
  if(sql.includes("sent_at=now(),verification_code=null"))marked=true;
  return {rows:[]};
 }};
 const process=createMailProcessor(db,{env,sendMail:async message=>{sent++;assert.equal(message.from.address,inbox);assert.equal(message.to,'recipient@example.com');assert.ok(!JSON.stringify(message).includes('fixture-only-key'));}});
 await process();assert.equal(sent,1);assert.equal(marked,true);
 total=75;await process();assert.equal(sent,1);
 const old=queries;delete env.AGENTMAIL_API_KEY;env.MAIL_GMAIL_USER='old@gmail.com';env.MAIL_GMAIL_APP_PASSWORD='old';await process();assert.equal(queries,old);assert.equal(sent,1);
});
