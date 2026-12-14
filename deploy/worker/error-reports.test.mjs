import test from 'node:test';
import assert from 'node:assert/strict';
import {validateErrorReport,issueContent,submitErrorReport,handleErrorReport,ErrorReportStore} from './error-reports.mjs';
import {proxyRequest} from './proxy.mjs';
const now=Date.now(),token='test-only-server-token';
const report=(extra={})=>({reportId:crypto.randomUUID(),errorCode:'SYS-HOST-012',occurredAt:new Date(now).toISOString(),requestId:crypto.randomUUID(),version:'0.50.0',portal:'student',...extra});
const issue=(r,number=123)=>({number,html_url:`https://github.com/easonlin2013927/704-class-system/issues/${number}`,body:issueContent(r).body});
function storage(){const data=new Map();return {data,get:async key=>structuredClone(data.get(key)),put:async(key,value)=>{data.set(key,structuredClone(value));},delete:async key=>data.delete(key),list:async({prefix})=>new Map([...data].filter(([key])=>key.startsWith(prefix)))};}
const options=fetchGitHub=>({token,now,ipKey:'hashed-ip',fetchGitHub});
test('reports accept only allowlisted diagnostics and never publish caller text, account data or URLs',()=>{
 const value=report({email:'private@example.com',password:'private-password',body:'@everyone private body',url:'https://example.com/?token=private',requestId:'<script>private</script>'});
 const clean=validateErrorReport(value,now),content=JSON.stringify(issueContent(clean));
 assert.equal(clean.requestId,'');assert.doesNotMatch(content,/private|@everyone|example\.com/);
 assert.deepEqual(Object.keys(clean),['reportId','errorCode','occurredAt','requestId','version','portal']);
 for(const change of [{errorCode:'invented'},{reportId:'invalid'},{version:'@everyone'},{portal:'admin @everyone'},{occurredAt:new Date(now-8*86400000).toISOString()}])assert.throws(()=>validateErrorReport(report(change),now),e=>e.supportCode==='SYS-RPT-006');
});
test('a report creates one fixed-repository issue and repeated submissions survive a new service instance',async()=>{
 const store=storage(),r=report();let calls=0;
 const fetchGitHub=async(url,opts)=>{calls++;assert.equal(url,'https://api.github.com/repos/easonlin2013927/704-class-system/issues');assert.equal(opts.method,'POST');assert.equal(opts.redirect,'manual','Pinned Worker runtime must not depend on the newer redirect:error compatibility flag');assert.equal(opts.headers.Authorization,'Bearer '+token);assert.match(JSON.parse(opts.body).body,new RegExp(r.reportId));return Response.json(issue(r),{status:201});};
 const first=await submitErrorReport(store,r,options(fetchGitHub));assert.equal(first.number,123);assert.equal(first.reused,false);
 const repeated=await submitErrorReport(store,r,options(fetchGitHub));assert.equal(repeated.reused,true);assert.equal(calls,1);
 await assert.rejects(submitErrorReport(store,{...r,errorCode:'SYS-WEB-004'},options(fetchGitHub)),e=>e.supportCode==='SYS-RPT-006');
});
test('a lost creation response is reconciled by reading GitHub, never by a second creation',async()=>{
 const store=storage(),r=report();let posts=0,gets=0;
 const fetchGitHub=async(_url,opts)=>{if(opts.method==='POST'){posts++;throw Error('connection reset after creation');}gets++;return Response.json([issue(r)]);};
 const first=await submitErrorReport(store,r,options(fetchGitHub));assert.equal(first.pending,true);
 const retry=await submitErrorReport(store,r,options(fetchGitHub));assert.equal(retry.number,123);assert.equal(retry.reused,true);assert.equal(posts,1);assert.equal(gets,1);
});
test('uncertain reports stay pending and repeated lookup clicks are throttled',async()=>{
 const store=storage(),r=report();let posts=0,gets=0;
 const fetchGitHub=async(_url,opts)=>{if(opts.method==='POST'){posts++;return new Response(null,{status:502});}gets++;return Response.json([]);};
 await submitErrorReport(store,r,options(fetchGitHub));
 assert.equal((await submitErrorReport(store,r,options(fetchGitHub))).supportCode,'SYS-RPT-008');
 await submitErrorReport(store,r,options(fetchGitHub));assert.equal(posts,1);assert.equal(gets,1);
});
test('missing configuration, expired permissions and creation quotas have distinct codes',async()=>{
 const r=report(),store=storage();
 await assert.rejects(submitErrorReport(store,r,{now}),e=>e.supportCode==='SYS-RPT-001');
 await assert.rejects(submitErrorReport(store,r,options(async()=>new Response(null,{status:401}))),e=>e.supportCode==='SYS-RPT-002');
 assert.equal(await store.get('report:'+r.reportId),undefined);
 await store.put('limits',{day:new Date(now).toISOString().slice(0,10),total:50,ips:{}});
 await assert.rejects(submitErrorReport(store,report(),options(()=>{throw Error('must not call');})),e=>e.supportCode==='SYS-RPT-003');
 await store.put('limits',{day:new Date(now).toISOString().slice(0,10),total:10,ips:{'hashed-ip':{start:now,count:10}}});
 await assert.rejects(submitErrorReport(store,report(),options(()=>{})),e=>e.supportCode==='SYS-RPT-003');
});
test('public reporting bypasses the failed API, rejects foreign origins and strips private fields before storage',async()=>{
 const r=report(),captured=[];
 const env={GITHUB_REPORT_TOKEN:token,ERROR_REPORT_STORE:{idFromName:name=>name,get:()=>({fetch:async request=>{captured.push(await request.json());return Response.json({issueUrl:issue(r).html_url,number:123});}})}};
 const req=(origin='https://easonlin2013927.github.io',value=r)=>new Request('https://704-announcement-api.easonlin2013927.workers.dev/public/error-reports',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(value)});
 const response=await proxyRequest(req(undefined,{...r,email:'private@example.com'}),{env,fetchUpstream:()=>{throw Error('must not contact failed API');}});
 assert.equal(response.status,200);assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://easonlin2013927.github.io');
 assert.match(captured[0].ipKey,/^[0-9a-f]{64}$/);assert.doesNotMatch(JSON.stringify(captured),/192\.0\.2\.1|private@example.com|test-only-server-token/);
 assert.equal((await handleErrorReport(req('https://evil.example'),env)).status,403);
 assert.equal((await handleErrorReport(req(),{})).status,503);
 assert.equal((await handleErrorReport(req(undefined,{...r,padding:'x'.repeat(3000)}),env)).status,400);
});
test('Durable Object serialization prevents simultaneous duplicate issue creation',async()=>{
 const store=storage(),r=report();let queue=Promise.resolve(),calls=0;
 const state={storage:store,blockConcurrencyWhile:fn=>{const run=queue.then(fn);queue=run.catch(()=>{});return run;}};
 const actor=new ErrorReportStore(state,{GITHUB_REPORT_TOKEN:token});actor.fetchGitHub=async()=>{calls++;return Response.json(issue(r),{status:201});};
 const request=()=>new Request('https://internal/report',{method:'POST',body:JSON.stringify({report:r,ipKey:'hash'})});
 const results=await Promise.all([actor.fetch(request()),actor.fetch(request())]);assert.equal(calls,1);assert.equal((await results[0].json()).number,123);assert.equal((await results[1].json()).reused,true);
});
test('scheduled storage cleanup removes old diagnostics and old IP counters without deleting recent deduplication records',async()=>{
 const store=storage();let alarm=0;store.setAlarm=async time=>alarm=time;
 await store.put('report:old',{createdAt:Date.now()-9*86400000});await store.put('report:recent',{createdAt:Date.now()});await store.put('limits',{day:'2000-01-01',total:1,ips:{hash:{count:1}}});
 const actor=new ErrorReportStore({storage:store,blockConcurrencyWhile:fn=>fn()},{});await actor.alarm();
 assert.equal(await store.get('report:old'),undefined);assert.ok(await store.get('report:recent'));assert.equal(await store.get('limits'),undefined);assert.ok(alarm>Date.now());
});
