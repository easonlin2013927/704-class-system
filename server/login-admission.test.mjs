import test from 'node:test';
import assert from 'node:assert/strict';
import {createLoginAdmission} from './login-admission.mjs';
test('bounded FIFO admission releases slots on failure and cancellation',async()=>{
 const gate=createLoginAdmission({maxActive:1,maxQueued:2,maxWaitMs:200});let release;const order=[];
 const first=gate.run(()=>new Promise(r=>release=r));
 await new Promise(r=>setTimeout(r,0));
 const abort=new AbortController();const cancelled=gate.run(()=>order.push('cancelled'),{signal:abort.signal});
 const next=gate.run(()=>{order.push('next');throw Error('fixture');});
 await assert.rejects(gate.run(()=>{}),{code:'LOGIN_BUSY'});
 abort.abort();await assert.rejects(cancelled,{name:'AbortError'});release();await first;
 await assert.rejects(next,/fixture/);assert.deepEqual(order,['next']);
 assert.equal(await gate.run(()=>42),42);assert.equal(gate.stats().active,0);
});
test('queued timeout and already aborted requests do not execute',async()=>{
 const gate=createLoginAdmission({maxActive:1,maxQueued:1,maxWaitMs:10});let release;
 const first=gate.run(()=>new Promise(r=>release=r));await new Promise(r=>setTimeout(r,0));
 await assert.rejects(gate.run(()=>assert.fail()),{code:'LOGIN_BUSY'});release();await first;
 await assert.rejects(gate.run(()=>assert.fail(),{signal:AbortSignal.abort()}),{name:'AbortError'});
});
