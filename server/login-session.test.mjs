import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {commitLoginSession,runLoginRequest} from './login-session.mjs';
test('late manual maintenance, cancellation during insert, and refund failure leave no session',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(`create table system_maintenance704(id int primary key,enabled boolean);insert into system_maintenance704 values(1,false);
   create table accounts704(id text primary key,role text,disabled boolean,password_hash text);insert into accounts704 values('fixture','student',false,'hash');
   create table sessions704(token_hash text,account_id text,expires_at timestamptz,user_agent text,firebase_user_id text,firebase_email text,firebase_binding_id text);`);
  const client={query:(...args)=>pg.query(...args),release(){}};
  const options={db:{connect:async()=>client},account:{id:'fixture',role:'student',password_hash:'hash'},portal:'student',tokenHash:'fixture-token',remember:false,userAgent:'',refund:async()=>{}};
  await pg.query('update system_maintenance704 set enabled=true');
  await assert.rejects(commitLoginSession(options),{code:'SYSTEM_MAINTENANCE'});
  await pg.query('update system_maintenance704 set enabled=false');
  const controller=new AbortController();const original=client.query;
  client.query=async(sql,args)=>{const result=await original(sql,args);if(sql.startsWith('insert into sessions704'))controller.abort();return result;};
  await assert.rejects(commitLoginSession({...options,signal:controller.signal}),{name:'AbortError'});
  client.query=original;
  await assert.rejects(commitLoginSession({...options,refund:async()=>{throw Error('refund failed');}}),/refund failed/);
  assert.equal((await pg.query('select count(*)::int as n from sessions704')).rows[0].n,0);
  assert.equal((await commitLoginSession(options)).id,'fixture');
 }finally{await pg.close();}
});
test('overall API budget returns LOGIN_BUSY before the proxy deadline and releases late connections',async()=>{
 const response={once(){},off(){}};
 await assert.rejects(runLoginRequest(response,signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')))),{timeoutMs:10}),{code:'LOGIN_BUSY',status:503});
 let resolve,released=0;const controller=new AbortController();
 const waiting=commitLoginSession({db:{connect:()=>new Promise(r=>resolve=r)},signal:controller.signal});
 controller.abort();await assert.rejects(waiting,{name:'AbortError'});resolve({release(){released++;}});await new Promise(r=>setTimeout(r,0));assert.equal(released,1);
});
