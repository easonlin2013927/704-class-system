import test from 'node:test';
import assert from 'node:assert/strict';
import {proxyRequest} from './proxy.mjs';
const origin='https://easonlin2013927.github.io',base='https://example.workers.dev';
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=3600','Set-Cookie':'never=forward'}});

test('login capacity is a local retry condition rather than a system failure page',async()=>{
 const response=await proxyRequest(new Request(base+'/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({portal:'student'})}),{fetchUpstream:async()=>json({code:'LOGIN_BUSY'},503)});
 assert.equal(response.status,503);assert.equal(response.headers.get('Retry-After'),'3');assert.equal(response.headers.get('Set-Cookie'),null);
 const data=await response.json();assert.equal(data.code,'LOGIN_BUSY');assert.equal(data.supportCode,undefined);
});
test('maintenance settings preserve authorization, method and body',async()=>{
 for(const method of ['GET','PUT']){
  const body=method==='PUT'?JSON.stringify({enabled:true}):undefined;
  const response=await proxyRequest(new Request(base+'/settings/maintenance',{method,headers:{Origin:origin,Authorization:'Bearer fixture','Content-Type':'application/json'},body}),{
   fetchUpstream:async(url,options)=>{
    assert.equal(new URL(url).pathname,'/settings/maintenance');
    assert.equal(options.method,method);
    assert.equal(options.headers.get('Authorization'),'Bearer fixture');
    if(body)assert.equal(new TextDecoder().decode(options.body),body);
    return json({enabled:true});
   },
  });
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
 }
});
test('password reset code verification preserves body, error and no-store without creating a session',async()=>{
 const path='/auth/email/password-reset/code/verify',body=JSON.stringify({challengeId:'11111111-1111-4111-8111-111111111111',code:'000000'});
 const response=await proxyRequest(new Request(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body}),{fetchUpstream:async(url,options)=>{assert.equal(new URL(url).pathname,path);assert.equal(new TextDecoder().decode(options.body),body);return json({message:'驗證碼錯誤',code:'SECURITY_CODE_INVALID'},400);}});
 assert.equal(response.status,400);assert.equal((await response.json()).code,'SECURITY_CODE_INVALID');assert.equal(response.headers.get('Cache-Control'),'no-store');assert.equal(response.headers.get('Set-Cookie'),null);
 assert.equal((await proxyRequest(new Request(base+'/auth/email/password-reset/code/arbitrary'))).status,404);
});

test('classroom replies, reminders and chat receipt routes preserve authorization',async()=>{
 const id='11111111-1111-4111-8111-111111111111';
 for(const path of [`/school/board/${id}/replies`,`/school/collections/${id}/remind`,`/school/chat-read/${id}`,`/school/chat-sent/${id}`]){
  const result=await proxyRequest(new Request(base+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer fixture','Content-Type':'application/json'},body:'{}'}),{fetchUpstream:async(url,options)=>{assert.equal(new URL(url).pathname,path);assert.equal(options.headers.get('Authorization'),'Bearer fixture');return json({ok:true});}});
  assert.equal(result.status,200);
 }
});

test('provider management forwards local authorization without replacing the session cookie',async()=>{
 for(const provider of ['google','github','microsoft'])for(const method of ['GET','POST','DELETE']){
  const path=method==='GET'?'/account/providers':'/account/providers/'+provider;
  const result=await proxyRequest(new Request(base+path,{method,headers:{Origin:origin,Authorization:'Bearer local-session','Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify({token:'google-token',current_password:'fixture-password'})})}),{fetchUpstream:async(url,options)=>{assert.equal(new URL(url).pathname,path);assert.equal(options.headers.get('Authorization'),'Bearer local-session');return json({ok:true});}});
  assert.equal(result.status,200);assert.equal(result.headers.get('Set-Cookie'),null);
 }
 assert.equal((await proxyRequest(new Request(base+'/account/providers/unsupported'))).status,404);
});
test('preflight is local and permits credentials only for the exact origin',async()=>{
 let hits=0;const request=new Request(base+'/login',{method:'OPTIONS',headers:{Origin:origin}});
 const r=await proxyRequest(request,{fetchUpstream:()=>{hits++;throw Error('unexpected');}});
 assert.equal(r.status,204);assert.equal(hits,0);assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);assert.equal(r.headers.get('Access-Control-Allow-Credentials'),'true');
 const denied=await proxyRequest(new Request(base+'/login',{method:'OPTIONS',headers:{Origin:'https://untrusted.example'}}));assert.equal(denied.status,403);
});
test('login forwards to fixed HTTPS destination and does not cache tokens/cookies',async()=>{
 const body=JSON.stringify({email:'fixture',password:'test-only'});
 const r=await proxyRequest(new Request(base+'/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:'private=not-forwarded'},body}),{fetchUpstream:async(url,options)=>{assert.equal(url,'https://api704.easonlin2013927.dpdns.org/login');assert.equal(new TextDecoder().decode(options.body),body);assert.equal(options.headers.get('Cookie'),null);assert.equal(options.headers.get('Origin'),origin);assert.equal(options.redirect,'manual');return json({token:'fixture-token'});}});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{token:'fixture-token'});assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('Set-Cookie'),null);
});
test('authenticated request keeps authorization and history cursor; query cannot select another host',async()=>{
 const id='11111111-1111-4111-8111-111111111111';
 const r=await proxyRequest(new Request(`${base}/school/rooms/${id}/messages?before=${id}&url=https://other.example`,{headers:{Authorization:'Bearer fixture'}}),{fetchUpstream:async(url,options)=>{assert.equal(new URL(url).host,'api704.easonlin2013927.dpdns.org');assert.equal(new URL(url).searchParams.get('before'),id);assert.equal(options.headers.get('Authorization'),'Bearer fixture');return json([]);}});assert.equal(r.status,200);
});

test('Firebase configuration and exchange are allowed; only successful exchanges set the session cookie',async()=>{
 const config=await proxyRequest(new Request(base+'/public/auth-config',{headers:{Origin:origin}}),{fetchUpstream:async url=>{assert.equal(new URL(url).pathname,'/public/auth-config');return json({firebase:{enabled:true,config:{projectId:'fixture'}}});}});
 assert.equal(config.status,200);assert.equal(config.headers.get('Cache-Control'),'no-store');
 const token='a'.repeat(64),body=JSON.stringify({token:'firebase-fixture',portal:'student',remember:true});
 const exchanged=await proxyRequest(new Request(base+'/auth/firebase',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body}),{fetchUpstream:async(url,options)=>{assert.equal(new URL(url).pathname,'/auth/firebase');assert.equal(new TextDecoder().decode(options.body),body);return json({token,remembered:true});}});
 assert.equal(exchanged.status,200);assert.equal((await exchanged.json()).token,token);assert.match(exchanged.headers.get('Set-Cookie'),new RegExp(`__Host-704session=${token}; Path=/; Secure; HttpOnly; SameSite=None; Partitioned; Max-Age=34560000`));assert.equal(exchanged.headers.get('Cache-Control'),'no-store');
 const denied=await proxyRequest(new Request(base+'/auth/firebase',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body}),{fetchUpstream:async()=>json({message:'沒有權限'},403)});
 assert.equal(denied.status,403);assert.equal(denied.headers.get('Set-Cookie'),null);assert.equal((await proxyRequest(new Request(base+'/auth/arbitrary'))).status,404);
});
test('reject oversized bodies, unknown paths, redirects, HTML challenges, and network failures',async()=>{
 let hits=0;const upstream=async()=>{hits++;return json({});};
 const huge=await proxyRequest(new Request(base+'/login',{method:'POST',body:'x'.repeat(4*1024*1024+1)}),{fetchUpstream:upstream});assert.equal(huge.status,413);assert.equal(hits,0);
 assert.equal((await proxyRequest(new Request(base+'/arbitrary/proxy'))).status,404);
 for(const response of [new Response(null,{status:302,headers:{Location:'https://other.example'}}),new Response('<html>challenge</html>',{status:403,headers:{'Content-Type':'text/html'}})])assert.equal((await proxyRequest(new Request(base+'/health'),{fetchUpstream:async()=>response})).status,502);
 assert.equal((await proxyRequest(new Request(base+'/health'),{fetchUpstream:async()=>{throw Error('network secret');}})).status,502);
});
test('API permission failures keep status and JSON message',async()=>{const r=await proxyRequest(new Request(base+'/admin/accounts',{headers:{Origin:origin,Authorization:'Bearer fixture'}}),{fetchUpstream:async()=>json({message:'沒有權限'},403)});assert.equal(r.status,403);assert.equal((await r.json()).message,'沒有權限');});
test('streams large file downloads without converting them to JSON',async()=>{const id='11111111-1111-4111-8111-111111111111',payload=new Uint8Array([1,2,3,4]);const r=await proxyRequest(new Request(`${base}/school/chat-attachments/${id}`,{headers:{Origin:origin}}),{fetchUpstream:async()=>new Response(payload,{headers:{'Content-Type':'application/octet-stream','Content-Length':'4','Content-Disposition':"attachment; filename*=UTF-8''file.bin"}})});assert.equal(r.status,200);assert.equal(r.headers.get('Content-Length'),'4');assert.equal(r.headers.get('Content-Disposition'),"attachment; filename*=UTF-8''file.bin");assert.deepEqual(new Uint8Array(await r.arrayBuffer()),payload);});
test('allows and streams authenticated backup downloads',async()=>{const id='11111111-1111-4111-8111-111111111111',payload=new Uint8Array([31,139,8,0]);const r=await proxyRequest(new Request(`${base}/school/backups/${id}/download`,{headers:{Origin:origin,Authorization:'Bearer fixture'}}),{fetchUpstream:async(url,options)=>{assert.equal(new URL(url).pathname,`/school/backups/${id}/download`);assert.equal(options.headers.get('Authorization'),'Bearer fixture');return new Response(payload,{headers:{'Content-Type':'application/gzip','Content-Length':'4','Content-Disposition':'attachment; filename="704-backup.json.gz"'}});}});assert.equal(r.status,200);assert.equal(r.headers.get('Content-Type'),'application/gzip');assert.equal(r.headers.get('Content-Length'),'4');assert.equal(r.headers.get('Content-Disposition'),'attachment; filename="704-backup.json.gz"');assert.deepEqual(new Uint8Array(await r.arrayBuffer()),payload);});
test('complete restore chunk and job status preserve proof headers, binary data and no-store',async()=>{
 const id='11111111-1111-4111-8111-111111111111',proof='a'.repeat(64);let called;
 const result=await proxyRequest(new Request('https://worker.example/school/restore-jobs/'+id,{headers:{Origin:'https://easonlin2013927.github.io','X-704-Restore-Token':proof}}),{fetchUpstream:async(url,options)=>{called={url,options};return Response.json({status:'done'});}});
 assert.equal(result.status,200);assert.equal(called.options.headers.get('X-704-Restore-Token'),proof);assert.equal(result.headers.get('Cache-Control'),'no-store');
 const bytes=new Uint8Array([0,10,128,255]);await proxyRequest(new Request('https://worker.example/school/restore-jobs/'+id+'/upload?offset=0',{method:'PATCH',headers:{Origin:'https://easonlin2013927.github.io',Authorization:'Bearer fixture','Content-Type':'application/octet-stream'},body:bytes}),{fetchUpstream:async(url,options)=>{assert.ok(url.endsWith('/upload?offset=0'));assert.deepEqual(options.body,bytes);return Response.json({uploaded:4});}});
});
