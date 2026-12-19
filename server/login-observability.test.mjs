import test from 'node:test';
import assert from 'node:assert/strict';
import {createLoginObservability} from './login-observability.mjs';
test('metrics contain bounded stage totals and no action payloads',async()=>{
 const metrics=createLoginObservability();try{
  await metrics.span('password',async()=> 'private-token');
  await assert.rejects(metrics.span('password',async()=>{throw Error('private-email');}));
  const gate={stats:()=>({active:0})};const snapshot=metrics.snapshot({},gate,gate);
  assert.equal(snapshot.stages.password.count,2);assert.equal(snapshot.stages.password.failures,1);
  assert.doesNotMatch(JSON.stringify(snapshot),/private/);
 }finally{metrics.close();}
});
