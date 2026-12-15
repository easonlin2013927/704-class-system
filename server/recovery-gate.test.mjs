import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {exclusiveRecovery,recoveryBusy,trackRequest,runBackground} from './recovery-gate.mjs';
test('recovery waits for existing requests and background workers, excludes a second recovery and always resumes after errors',async()=>{
 const res=new EventEmitter();trackRequest(res);let release,entered=false;const background=runBackground(()=>new Promise(resolve=>{release=resolve;}));
 const operation=exclusiveRecovery(async()=>{entered=true;await assert.rejects(exclusiveRecovery(async()=>{}),/已有/);throw Error('fixture failure');});assert.equal(recoveryBusy(),true);await runBackground(()=>{throw Error('must not run');});await new Promise(resolve=>setTimeout(resolve,60));assert.equal(entered,false);res.emit('finish');res.emit('close');release();await background;await assert.rejects(operation,/fixture failure/);assert.equal(entered,true);assert.equal(recoveryBusy(),false);
});
