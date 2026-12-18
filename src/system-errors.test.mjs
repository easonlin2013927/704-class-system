import test from 'node:test';
import assert from 'node:assert/strict';
import {errorCard,errorDocument,systemErrors,errorWikiUrl} from './system-errors.js';
import {fetchApiResponse,systemReader,readSystemBlob} from './api-response.js';
import {proxyRequest} from '../deploy/worker/proxy.mjs';
import {readFileSync} from 'node:fs';
const origin='https://easonlin2013927.github.io';
const request=(accept='application/json')=>new Request('https://example.workers.dev/health',{headers:{Origin:origin,Accept:accept}});
test('every released error code has a Wiki reference',()=>{
 const wiki=readFileSync(new URL('../docs/wiki/System-Error-Codes.md',import.meta.url),'utf8');
 for(const code of Object.keys(systemErrors))assert.ok(wiki.includes('`'+code+'`'),code);
});
test('gateway hides platform HTML, assigns diagnostic codes and returns standalone HTML only for navigation',async()=>{
 for(const [status,code] of [[502,'SYS-HOST-009'],[522,'SYS-HOST-013'],[525,'SYS-HOST-016']]){
  const fetchUpstream=async()=>new Response('<h1>Cloudflare secret diagnostic</h1>',{status,headers:{'Content-Type':'text/html'}});
  const json=await proxyRequest(request(),{fetchUpstream});
  assert.equal(json.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal(json.headers.get('Cache-Control'),'no-store');
  const body=await json.json();assert.equal(body.supportCode,code);assert.ok(body.requestId);
  assert.doesNotMatch(JSON.stringify(body),/secret diagnostic/);
  const html=await proxyRequest(request('text/html'),{fetchUpstream});
  assert.match(html.headers.get('Content-Type'),/text\/html/);
  assert.match(await html.text(),new RegExp(code));
 }
});
test('gateway distinguishes malformed JSON, redirects and network failure; maintenance remains recognizable',async()=>{
 for(const [reply,code] of [[()=>new Response('{oops',{headers:{'Content-Type':'application/json'}}),'SYS-API-003'],[()=>new Response(null,{status:302}),'SYS-HOST-006'],[()=>{throw Error('secret hostname');},'SYS-HOST-005']]){
  const result=await proxyRequest(request(),{fetchUpstream:async()=>reply()});
  assert.equal((await result.json()).supportCode,code);
 }
 const result=await proxyRequest(request(),{fetchUpstream:async()=>new Response(JSON.stringify({code:'SYSTEM_MAINTENANCE',message:'maintenance'}),{status:503,headers:{'Content-Type':'application/json'}})});
 assert.equal((await result.json()).code,'SYSTEM_MAINTENANCE');
});
test('frontend rejects HTML, invalid JSON and server failures without leaking raw text; ordinary login failures stay local',async()=>{
 for(const response of [new Response('<h1>Cloudflare</h1>',{status:502}),new Response('<html>challenge</html>',{status:403}),new Response('{oops')]){
  await assert.rejects(fetchApiResponse('/api',{}, {fetchImpl:async()=>response,report:false}),error=>!!error.supportCode&&!error.message.includes('<'));
 }
 const result=await fetchApiResponse('/api',{}, {fetchImpl:async()=>new Response(JSON.stringify({code:'SYSTEM_MAINTENANCE'}),{status:503}),report:false});
 assert.equal(result.data.code,'SYSTEM_MAINTENANCE');
 const denied=await fetchApiResponse('/api',{}, {fetchImpl:async()=>new Response(JSON.stringify({message:'wrong password'}),{status:401}),report:false});
 assert.equal(denied.data.message,'wrong password');
});
test('timeouts are coded and explicit caller cancellation stays cancellation',async()=>{
 const stalled=async(_url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}));
 await assert.rejects(fetchApiResponse('/api',{}, {fetchImpl:stalled,timeoutMs:10,report:false}),e=>e.supportCode==='SYS-NET-005');
 const controller=new AbortController();
 const pending=fetchApiResponse('/api',{signal:controller.signal},{fetchImpl:stalled,report:false});
 controller.abort();await assert.rejects(pending,e=>e.name==='AbortError'&&!e.supportCode);
 const bodyStall=async(_url,{signal})=>new Response(new ReadableStream({start(stream){signal.addEventListener('abort',()=>stream.error(new DOMException('Aborted','AbortError')),{once:true});}}),{headers:{'Content-Type':'application/json'}});
 await assert.rejects(fetchApiResponse('/api',{}, {fetchImpl:bodyStall,timeoutMs:10,report:false}),e=>e.supportCode==='SYS-NET-006');
});
test('all diagnostic cards have an icon, safe reference, time, code and wiki; document does not depend on remote assets',()=>{
 for(const code of Object.keys(systemErrors)){
  const markup=errorCard(code,{requestId:'<img src=x onerror=alert(1)>',version:'0.test'});
  assert.match(markup,/<svg/);assert.match(markup,new RegExp(code));assert.ok(markup.includes('href="'+errorWikiUrl(code)+'"'));
  assert.doesNotMatch(markup,/<img/);
  const html=errorDocument(code);assert.match(html,/<style>/);assert.doesNotMatch(html,/<(?:script|link)[^>]+(?:src|href)=/);
 }
});

test('SYS-WEB-006 links directly to a dedicated and searchable Wiki guide',()=>{
 const guide=readFileSync(new URL('../docs/wiki/SYS-WEB-006.md',import.meta.url),'utf8');assert.match(guide,/SYS-WEB-006/);assert.match(guide,/currentTarget/);assert.match(guide,/測試郵件/);
 assert.match(errorWikiUrl('SYS-WEB-006'),/\/wiki\/SYS-WEB-006$/);
});

test('interrupted attachment streams and blobs produce a support code instead of a raw transport error',async()=>{
 const broken=()=>new Response(new ReadableStream({start(stream){stream.error(Error('raw transport diagnostic'));}}));
 const reader=systemReader(broken());
 await assert.rejects(reader.read(),e=>e.supportCode==='SYS-NET-008');reader.releaseLock();
 await assert.rejects(readSystemBlob(broken()),e=>e.supportCode==='SYS-NET-007');
});
