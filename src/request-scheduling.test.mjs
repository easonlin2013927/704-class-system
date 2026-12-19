import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequestScheduler} from './request-scheduling.js';
test('coalesces only identical concurrent reads, isolates identities and invalidates writes',async()=>{
 const scheduler=createRequestScheduler();let calls=0,release;
 const action=()=>{calls++;return new Promise(r=>release=r);};
 const a=scheduler.read('user-a','/x',action),b=scheduler.read('user-a','/x',action);
 await Promise.resolve();assert.equal(calls,1);release({id:'a'});assert.deepEqual(await a,await b);
 assert.equal(await scheduler.read('user-b','/x',async()=> 'b'),'b');
 scheduler.invalidate();assert.equal(await scheduler.read('user-a','/x',async()=> 'new'),'new');
});
