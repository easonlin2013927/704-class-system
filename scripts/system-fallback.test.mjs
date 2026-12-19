import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('navigation prefers the current online shell and retains cached offline access',async()=>{
 const source=readFileSync(new URL('../dist/service-worker.js',import.meta.url),'utf8');
 for(const online of [true,false]){
  const handlers={},saved=[];
  const context={self:{addEventListener:(name,handler)=>handlers[name]=handler,location:{origin:'https://school.example'}},caches:{match:async()=>new Response('old cached app'),open:async()=>({put:async(key,response)=>saved.push(await response.text())})},fetch:async()=>{if(!online)throw Error('offline');return new Response('current app');},AbortController,URL,Response,setTimeout,clearTimeout};
  runInNewContext(source,context);let response;
  handlers.fetch({request:{method:'GET',mode:'navigate',url:'https://school.example/admin/'},respondWith:p=>response=p,waitUntil:()=>{}});
  assert.equal(await(await response).text(),online?'current app':'old cached app');
  if(online)assert.deepEqual(saved,['current app']);
 }
});

test('a cache write failure does not discard a healthy page response',async()=>{
 const source=readFileSync(new URL('../dist/service-worker.js',import.meta.url),'utf8'),handlers={};
 runInNewContext(source,{self:{addEventListener:(name,handler)=>handlers[name]=handler,location:{origin:'https://school.example'}},caches:{match:async()=>new Response('old'),open:async()=>{throw Error('cache unavailable');}},fetch:async()=>new Response('current app'),AbortController,URL,Response,setTimeout,clearTimeout});
 let response;handlers.fetch({request:{method:'GET',mode:'navigate',url:'https://school.example/admin/'},respondWith:p=>response=p,waitUntil:()=>{}});
 assert.equal(await(await response).text(),'current app');
});

test('activation removes only this system stale caches and preserves other sites on the origin',async()=>{
 const source=readFileSync(new URL('../dist/service-worker.js',import.meta.url),'utf8'),handlers={},removed=[];
 const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
 runInNewContext(source,{self:{addEventListener:(name,handler)=>handlers[name]=handler,registration:{},clients:{claim:async()=>{}}},caches:{keys:async()=>['704-class-system-old',`704-class-system-${version}`,'other-app-cache'],delete:async key=>removed.push(key)}});
 let done;handlers.activate({waitUntil:p=>done=p});await done;assert.deepEqual(removed,['704-class-system-old']);
});
test('the built boot guard runs before application styles and scripts; unknown Pages routes have a standalone status page',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const guard=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(guard);assert.ok(html.indexOf('<script>')<html.indexOf('<link rel="stylesheet"'));
 const handlers={};runInNewContext(guard,{window:{addEventListener:(type,handler)=>handlers[type]=handler}});
 assert.equal(typeof handlers.error,'function');assert.equal(typeof handlers.unhandledrejection,'function');
 assert.match(readFileSync(new URL('../dist/404.html',import.meta.url),'utf8'),/SYS-WEB-011/);
});
test('service worker replaces failed navigations and auth-action responses without returning a login shell for email actions',async()=>{
 const source=readFileSync(new URL('../dist/service-worker.js',import.meta.url),'utf8');
 for(const path of ['/student/','/auth-action/']){
  const handlers={};const context={self:{addEventListener:(name,handler)=>handlers[name]=handler,location:{origin:'https://school.example'}},caches:{match:async()=>undefined},fetch:async()=>new Response('<h1>platform failure</h1>',{status:502}),AbortController,URL,Response,setTimeout,clearTimeout};
  runInNewContext(source,context);
  let response;
  handlers.fetch({request:{method:'GET',mode:'navigate',url:'https://school.example'+path},respondWith:p=>response=p,waitUntil:()=>{}});
  const result=await response;assert.equal(result.status,503);
  const html=await result.text();assert.match(html,new RegExp(path==='/auth-action/'?'SYS-WEB-010':'SYS-WEB-008'));assert.doesNotMatch(html,/platform failure|login-form/);
 }
});
