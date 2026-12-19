import test from 'node:test';
import assert from 'node:assert/strict';
import {withLoginSpan,loginPerformanceSnapshot} from './login-performance.js';
test('stage metrics include failures without recording action results or secrets',async()=>{
 assert.equal(await withLoginSpan('backend',async()=> 'secret-token'),'secret-token');
 await assert.rejects(withLoginSpan('backend',async()=>{throw Error('secret-password');}),/secret-password/);
 await withLoginSpan('not-allowed',async()=> 'private-email');
 const metrics=loginPerformanceSnapshot();assert.equal(metrics.backend.count,2);assert.equal(metrics.backend.failures,1);
 assert.doesNotMatch(JSON.stringify(metrics),/secret|private|not-allowed/);
});
