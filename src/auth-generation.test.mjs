import test from 'node:test';
import assert from 'node:assert/strict';
import {cloud} from './cloud.js';
test('late login and old 401 cannot replace or expire the new identity',async()=>{
 const events=[],pending=[];globalThis.window={dispatchEvent:event=>events.push(event.type)};
 globalThis.CustomEvent=class extends Event{constructor(type,options){super(type);this.detail=options.detail;}};
 let oldRead;
 globalThis.fetch=async(url,options)=>{
  if(url.endsWith('/login'))return new Promise(resolve=>pending.push(resolve));
  if(url.endsWith('/school/old'))return new Promise(resolve=>oldRead=resolve);
  if(url.endsWith('/logout'))return Response.json({ok:true});
  return Response.json({authorization:options.headers.Authorization});
 };
 const a=cloud.login('a','password','student');await new Promise(r=>setTimeout(r,0));
 cloud.logout();const b=cloud.login('b','password','student');await new Promise(r=>setTimeout(r,0));
 pending[1](Response.json({token:'token-b',profile:{id:'b'}}));assert.equal((await b).id,'b');
 pending[0](Response.json({token:'token-a',profile:{id:'a'}}));await assert.rejects(a,{name:'AbortError'});
 assert.equal((await cloud.school('permissions')).authorization,'Bearer token-b');
 const read=cloud.school('old');await new Promise(r=>setTimeout(r,0));
 const c=cloud.login('c','password','student');await new Promise(r=>setTimeout(r,0));pending[2](Response.json({token:'token-c',profile:{id:'c'}}));await c;
 oldRead(Response.json({message:'Expired'},{status:401}));await assert.rejects(read,{name:'AbortError'});
 assert.ok(!events.includes('session-expired'));assert.equal((await cloud.school('permissions')).authorization,'Bearer token-c');
 const oldFailure=cloud.school('old');await new Promise(r=>setTimeout(r,0));
 const d=cloud.login('d','password','student');await new Promise(r=>setTimeout(r,0));pending[3](Response.json({token:'token-d',profile:{id:'d'}}));await d;
 oldRead(Response.json({message:'Old service error'},{status:503}));await assert.rejects(oldFailure,{name:'AbortError'});
 assert.ok(!events.includes('system-failure'));
});
