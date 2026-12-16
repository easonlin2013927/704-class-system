import test from 'node:test';
import assert from 'node:assert/strict';
import {proxyRequest} from './proxy.mjs';
import {boundedOperation} from './operations.mjs';
const base='https://example.workers.dev',origin='https://easonlin2013927.github.io';
const plan={enabled:true,active:true,upcoming:false,startsAt:new Date(Date.now()-60000).toISOString(),endsAt:new Date(Date.now()+60000).toISOString(),reason:'更新主機'};
const env={OPERATIONS_BRIDGE_TOKEN:'test-bridge-only',OPERATIONS_SERVICE:{fetch:async request=>{
 if(new URL(request.url).pathname==='/schedule')return Response.json(plan);
 assert.equal(request.headers.get('Authorization'),'Bearer test-bridge-only');return Response.json({config:{schedule:plan},state:{}});
}}};
const request=(path,method='GET',value)=>new Request(base+path,{method,headers:{Origin:origin,Authorization:'Bearer session','Content-Type':'application/json'},...(value?{body:JSON.stringify(value)}:{})});
const json=value=>Response.json(value);
test('maintenance notices use the saved schedule, authenticate admins and return queue acceptance',async()=>{
 let calls=0;
 const response=await proxyRequest(request('/settings/operations/maintenance-notice','POST',{schedule:{reason:'unsaved'}}),{env,fetchUpstream:async(url,options)=>{
  if(url.endsWith('/me'))return json({role:'admin'});
  assert.ok(url.endsWith('/school/maintenance-notices'));assert.equal(options.method,'POST');assert.deepEqual(JSON.parse(options.body).schedule,plan);calls++;
  return Response.json({accounts:2,mailboxes:3,reused:false},{status:202});
 }});
 assert.equal(response.status,202);assert.equal((await response.json()).mailboxes,3);assert.equal(calls,1);
 const failed=await proxyRequest(request('/settings/operations/maintenance-notice','POST'),{env,fetchUpstream:async url=>url.endsWith('/me')?json({role:'admin'}):new Response('<html>Cloudflare</html>',{status:502})});
 assert.equal(failed.status,409);assert.doesNotMatch(await failed.text(),/Cloudflare|<html>/);
});
test('retired device routes do not touch the API and operation deadlines abort hung bindings',async()=>{
 for(const path of ['/school/push-key','/school/push-subscription','/school/broadcast-latest','/school/broadcasts']){
  const response=await proxyRequest(request(path),{env,fetchUpstream:()=>{throw Error('must not call API');}});assert.equal(response.status,410);
 }
 let signal;await assert.rejects(boundedOperation(value=>{signal=value;return new Promise(()=>{});},5),/timeout/i);assert.equal(signal.aborted,true);
});
test('planned maintenance denies non-admin password/provider login before touching the API and keeps banner available during downtime',async()=>{
 for(const portal of ['student','teacher','assistant'])for(const path of ['/login','/auth/firebase']){
  const response=await proxyRequest(request(path,'POST',{portal}),{env,fetchUpstream:()=>{throw Error('must not authenticate');}});
  assert.equal(response.status,503);assert.equal((await response.json()).code,'SYSTEM_MAINTENANCE');
 }
 const banner=await proxyRequest(request('/public/banner'),{env,fetchUpstream:()=>{throw Error('API is down');}});assert.equal((await banner.json()).maintenance.schedule.reason,'更新主機');
});
test('admin login and restored sessions remain available; existing profile writes are not discarded',async()=>{
 const login=await proxyRequest(request('/login','POST',{portal:'admin'}),{env,fetchUpstream:async()=>json({profile:{role:'admin'}})});assert.equal(login.status,200);
 for(const role of ['student','teacher','assistant','admin']){
  const response=await proxyRequest(request('/me'),{env,fetchUpstream:async()=>json({role})});assert.equal(response.status,role==='admin'?200:503);
 }
 const updated=await proxyRequest(request('/me','PATCH',{display_name:'name'}),{env,fetchUpstream:async()=>json({role:'student'})});assert.equal(updated.status,200);
});
test('operations settings authorize the actual admin role and required security setup, never site-settings capability alone',async()=>{
 for(const role of ['student','assistant','teacher']){
  const response=await proxyRequest(request('/settings/operations'),{env,fetchUpstream:async()=>json({role,permissions:{site_settings:true}})});assert.equal(response.status,403);
 }
 const blocked=await proxyRequest(request('/settings/operations'),{env,fetchUpstream:async()=>json({role:'admin',must_change_password:true})});assert.equal(blocked.status,403);
 const allowed=await proxyRequest(request('/settings/operations'),{env,fetchUpstream:async()=>json({role:'admin'})});assert.equal(allowed.status,200);assert.equal(allowed.headers.get('Cache-Control'),'no-store');
});
test('monitor service failure closes non-admin login checks while allowing genuine admins to log in and restore',async()=>{
 const broken={OPERATIONS_SERVICE:{fetch:async()=>{throw Error('down');}}};
 assert.equal((await proxyRequest(request('/login','POST',{portal:'student'}),{env:broken,fetchUpstream:async()=>json({})})).status,503);
 assert.equal((await proxyRequest(request('/login','POST',{portal:'admin'}),{env:broken,fetchUpstream:async()=>json({profile:{role:'admin'}})})).status,200);
 assert.equal((await proxyRequest(request('/me'),{env:broken,fetchUpstream:async()=>json({role:'admin'})})).status,200);
 assert.equal((await proxyRequest(request('/me'),{env:broken,fetchUpstream:async()=>json({role:'student'})})).status,503);
});
