import test from 'node:test';
import assert from 'node:assert/strict';
import {cloud} from './cloud.js';
globalThis.window={dispatchEvent(){}};
globalThis.CustomEvent=class extends Event{constructor(type,options){super(type);this.detail=options.detail;}};

test('logout revokes cookie-only restored sessions even without an in-memory bearer',async()=>{
 const calls=[];globalThis.fetch=async(url,options)=>{calls.push({url,options});return Response.json({ok:true});};
 await cloud.logout();assert.equal(calls.length,1);assert.ok(calls[0].url.endsWith('/logout'));
 assert.equal(calls[0].options.method,'POST');assert.equal(calls[0].options.credentials,'include');
 assert.equal(calls[0].options.headers.Authorization,undefined);
});

test('logout preserves the old bearer for revocation after clearing local identity',async()=>{
 const calls=[];globalThis.fetch=async(url,options)=>{calls.push({url,options});return Response.json(url.endsWith('/login')?{token:'test-bearer',profile:{id:'test'}}:{ok:true});};
 await cloud.login('test','test-password','admin');await cloud.logout();
 assert.ok(calls.at(-1).url.endsWith('/logout'));assert.equal(calls.at(-1).options.headers.Authorization,'Bearer test-bearer');
});

test('a new login waits until cookie session revocation has settled',async()=>{
 const calls=[];let release;globalThis.fetch=async(url)=>{calls.push(url);if(url.endsWith('/logout'))return new Promise(resolve=>release=()=>resolve(Response.json({ok:true})));return Response.json({token:'new-bearer',profile:{id:'new'}});};
 const logout=cloud.logout(),login=cloud.login('new','test-password','admin');await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(calls.filter(url=>url.endsWith('/login')).length,0);assert.equal(typeof release,'function');
 release();await logout;assert.equal((await login).id,'new');
});
