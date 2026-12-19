import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readSchedule} from '../worker/operations.mjs';
test('schedule is readable while probes wait; parallel jobs are not duplicated',async()=>{
 const built=await build({entryPoints:[fileURLToPath(new URL('./index.mjs',import.meta.url))],bundle:true,format:'esm',platform:'node',write:false,plugins:[{name:'no-mail',setup(b){b.onResolve({filter:/^cloudflare:sockets$/},()=>({path:'s',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export function connect(){throw Error("No SMTP in tests")}'}));}}]});
 const {OperationsControl}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
 const stored=new Map();let calls=0,release;const gate=new Promise(r=>release=r),original=globalThis.fetch;
 globalThis.fetch=async url=>{calls++;await gate;return String(url).endsWith('/health')?Response.json({status:'ok'}):new Response('704班級系統 app-fixture');};
 try{
  const object=new OperationsControl({storage:{get:async k=>structuredClone(stored.get(k)),put:async(k,v)=>stored.set(k,structuredClone(v))},blockConcurrencyWhile:async f=>f()},{});
  const first=object.fetch(new Request('https://fixture/admin/check',{method:'POST'}));
  await new Promise(r=>setTimeout(r,10));
  const second=object.fetch(new Request('https://fixture/admin/check',{method:'POST'}));
  const schedule=await Promise.race([readSchedule({OPERATIONS_SERVICE:{fetch:r=>object.fetch(r)}}),new Promise((_,reject)=>setTimeout(()=>reject(Error('Blocked by probe')),150))]);
  assert.equal(schedule.active,false);assert.equal(calls,2);release();await first;await second;assert.equal(calls,2);
 }finally{release();globalThis.fetch=original;}
});
