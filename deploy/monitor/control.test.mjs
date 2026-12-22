import test from 'node:test';
import assert from 'node:assert/strict';
import {initialConfig,validateSchedule,scheduleStatus,mergeMaintenance,recordChecks,deliverNext,backupHeartbeat} from './control.mjs';
const now=Date.now(),good={api:{ok:true,reason:'OK',latencyMs:10},website:{ok:true,reason:'OK',latencyMs:10}},bad={...good,api:{ok:false,reason:'HTTP_502',latencyMs:20}};
test('scheduled maintenance has exact boundaries, safe validation and never disables manual maintenance',()=>{
 const plan=validateSchedule({enabled:true,startsAt:new Date(now+60000).toISOString(),endsAt:new Date(now+3600000).toISOString(),reason:'主機更新'},now);
 assert.equal(scheduleStatus(plan,now).upcoming,true);assert.equal(scheduleStatus(plan,now+60000).active,true);assert.equal(scheduleStatus(plan,now+3600000).active,false);
 assert.equal(mergeMaintenance({enabled:true},scheduleStatus(plan,now+3600000)).enabled,true);
 for(const change of [{endsAt:new Date(now).toISOString()},{reason:''},{startsAt:'invalid'},{endsAt:new Date(now+8*86400000).toISOString()}])assert.throws(()=>validateSchedule({...plan,...change},now));
});
test('three consecutive failures queue one alert; two successes queue one recovery only after accepted mail',async()=>{
 const config=initialConfig();let state;
 for(let i=0;i<2;i++)state=recordChecks(state,bad,config,now+i*60000);assert.equal(state.queue.length,0);
 state=recordChecks(state,bad,config,now+120000);assert.equal(state.queue.length,1);
 state=recordChecks(state,bad,config,now+180000);assert.equal(state.queue.length,1);
 let sends=0;state=await deliverNext(state,async()=>{sends++;return {accepted:true};},now+180000);
 assert.equal(state.services.api.downSent,true);assert.equal(sends,1);
 state=recordChecks(state,good,config,now+240000);assert.equal(state.queue.length,0);
 state=recordChecks(state,good,config,now+300000);assert.equal(state.queue[0].kind,'recovery');
 state=await deliverNext(state,async()=>{sends++;return {accepted:true};},now+300000);state=recordChecks(state,good,config,now+360000);
 assert.equal(sends,2);assert.equal(state.queue.length,0);
});
test('planned and bounded backup outages suppress API alerts while website alerts remain active',()=>{
 const config=initialConfig();config.schedule={enabled:true,startsAt:new Date(now-60000).toISOString(),endsAt:new Date(now+300000).toISOString(),reason:'更新'};
 const both={api:bad.api,website:bad.api};let state;
 for(let i=0;i<3;i++)state=recordChecks(state,both,config,now+i*60000);
 assert.deepEqual(state.queue.map(item=>item.target),['website']);
 state=recordChecks(state,both,config,now+360000);assert.ok(state.queue.some(item=>item.target==='api'));
 let backup=backupHeartbeat(undefined,{phase:'configured',jobId:'setup-job-0001'},now);backup=backupHeartbeat(backup,{phase:'start',jobId:'backup-job-0001'},now);
 for(let i=0;i<3;i++)backup=recordChecks(backup,bad,initialConfig(),now+i*60000);
 assert.equal(backup.queue.length,0);backup=recordChecks(backup,bad,initialConfig(),now+11*60000);assert.equal(backup.queue[0].kind,'outage');
});
test('mail rejection retains safe delivery diagnostics and does not claim accepted or retry indefinitely',async()=>{
 let state;for(let i=0;i<3;i++)state=recordChecks(state,bad,initialConfig(),now+i*60000);
 let calls=0;for(let i=0;i<5;i++)state=await deliverNext(state,async()=>{calls++;throw Object.assign(Error('password must not leak'),{code:'SMTP_AUTH_REJECTED'});},now+(i+1)*3600000);
 assert.equal(calls,3);assert.equal(state.services.api.downSent,false);assert.equal(state.lastNotification.code,'SMTP_AUTH_REJECTED');assert.doesNotMatch(JSON.stringify(state),/password must not leak/);
 state=recordChecks(state,good,initialConfig(),now+6*3600000);state=recordChecks(state,good,initialConfig(),now+7*3600000);assert.equal(state.queue.length,0);
});
test('backup success requires database and archive verification; failures and stale backups generate independent alerts',()=>{
 let state=backupHeartbeat(undefined,{phase:'configured',jobId:'setup-job-0001'},now);
 state=backupHeartbeat(state,{phase:'start',jobId:'backup-job-0001'},now);
 assert.throws(()=>backupHeartbeat(state,{phase:'verified',jobId:'backup-job-0001',databaseVerified:false,archiveVerified:true,snapshotId:'a'.repeat(64)},now));
 state=backupHeartbeat(state,{phase:'failed',jobId:'backup-job-0001',errorCode:'BACKUP_RESTORE_FAILED'},now);assert.equal(state.queue[0].kind,'backup-failed');
 state=backupHeartbeat(state,{phase:'start',jobId:'backup-job-0002'},now);state=backupHeartbeat(state,{phase:'verified',jobId:'backup-job-0002',databaseVerified:true,archiveVerified:true,snapshotId:'a'.repeat(64)},now);
 assert.equal(state.backup.status,'verified');const config=initialConfig();config.backupEnabled=true;
 state=recordChecks(state,good,config,now+37*3600000);assert.ok(state.queue.some(item=>item.kind==='backup-stale'));
});

test('a planned window clears previously queued outage mail and daily delivery caps roll over',async()=>{
 const now=Date.UTC(2026,11,22,23,55);
 let state;const config=initialConfig();for(let i=0;i<3;i++)state=recordChecks(state,bad,config,now+i*60000);
 assert.equal(state.queue.length,1);config.schedule={enabled:true,startsAt:new Date(now).toISOString(),endsAt:new Date(now+600000).toISOString(),reason:'維護'};
 state=recordChecks(state,bad,config,now+180000);assert.equal(state.queue.length,0);
 config.schedule.enabled=false;state=recordChecks(state,bad,config,now+700000);state.deliveryDay=new Date(now+700000).toISOString().slice(0,10);state.sentToday=20;
 let sent=0;await deliverNext(state,async()=>{sent++;return {accepted:true};},now+700000);assert.equal(sent,0);assert.equal(state.lastNotification.code,'SMTP_DAILY_LIMIT');
 await deliverNext(state,async()=>{sent++;return {accepted:true};},now+700000+86400000);assert.equal(sent,1);assert.equal(state.sentToday,1);
});
