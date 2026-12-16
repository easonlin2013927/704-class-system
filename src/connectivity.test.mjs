import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {probeWebsite} from './connectivity.js';
import {systemError} from './system-errors.js';
import {fetchApiResponse} from './api-response.js';

test('a readable HTTP response proves network reachability even when the browser says offline or the probe file is missing',async()=>{
 for(const status of [200,404,405,503]){
  let options;
  await probeWebsite({baseURI:'https://school.example/',fetchImpl:async(_url,value)=>{options=value;return new Response(null,{status});}});
  assert.equal(options.method,'HEAD');assert.equal(options.cache,'no-store');
 }
 await assert.rejects(probeWebsite({baseURI:'https://school.example/',fetchImpl:async()=>{throw TypeError('network');}}),error=>error.supportCode==='SYS-NET-011');
 await assert.rejects(probeWebsite({baseURI:'https://school.example/',timeoutMs:5,fetchImpl:(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('cancel','AbortError'))))}),error=>error.supportCode==='SYS-NET-012');
});

test('offline hints never hide the application; visibility pauses checks and cancels stale wake-up failures',async()=>{
 const windowHandlers={},documentHandlers={},timers=new Map(),reports=[];let next=0,checks=0,mode='success',pendingSignal;
 const document={visibilityState:'visible',addEventListener:(name,handler)=>documentHandlers[name]=handler,removeEventListener(){},createElement(){throw Error('Must not create a blocking offline screen');}};
 const context={document,navigator:{onLine:false},window:{addEventListener:(name,handler)=>windowHandlers[name]=handler,removeEventListener(){}},setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id),setInterval:()=>999,clearInterval(){},AbortController,systemError,reportSystemError:error=>reports.push(error)};
 const source=readFileSync(new URL('./connectivity.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
 runInNewContext(source,context);
 const cleanup=context.initConnectivityGuard('test',{probe:async({signal})=>{checks++;if(mode==='success')return;pendingSignal=signal;await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('sleep cancellation'))));}});
 const fire=async()=>{const callbacks=[...timers.values()];timers.clear();for(const callback of callbacks)await callback();};
 assert.equal(reports.length,0);windowHandlers.offline();assert.equal(checks,0);await fire();assert.equal(checks,1);assert.equal(reports.length,0);
 mode='pending';windowHandlers.online();const checking=fire();await Promise.resolve();
 document.visibilityState='hidden';documentHandlers.visibilitychange();assert.equal(pendingSignal.aborted,true);await checking;assert.equal(reports.length,0);
 mode='success';document.visibilityState='visible';documentHandlers.visibilitychange();await fire();assert.equal(checks,3);cleanup();
});

test('only completed successful API responses emit recovery evidence; failed writes are never replayed',async()=>{
 globalThis.window=new EventTarget();let successes=0,calls=0;
 window.addEventListener('system-reachable',()=>successes++);
 const options={method:'PUT',body:'{"enabled":true}'};
 const result=await fetchApiResponse('https://api.example/settings',options,{fetchImpl:async()=>{calls++;return Response.json({enabled:true});},report:false});
 assert.equal(result.data.enabled,true);assert.equal(successes,1);assert.equal(calls,1);
 await assert.rejects(fetchApiResponse('https://api.example/settings',options,{fetchImpl:async()=>{calls++;return new Response('<html>bad</html>',{headers:{'Content-Type':'text/html'}});},report:false}));
 assert.equal(successes,1);assert.equal(calls,2);delete globalThis.window;
});
