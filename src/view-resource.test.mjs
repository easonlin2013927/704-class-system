import test from 'node:test';
import assert from 'node:assert/strict';
import {createViewResource} from './view-resource.js';
test('shares pending work and keeps stale results from marking a new identity ready',async()=>{
 const resource=createViewResource();let a,b,calls=0;
 const first=resource.load('a',()=>{calls++;return new Promise(r=>a=r);});
 const same=resource.load('a',()=>assert.fail());assert.equal(first,same);
 const second=resource.load('b',()=>new Promise(r=>b=r));await Promise.resolve();
 a();await first;assert.equal(resource.ready('b'),false);b();await second;
 assert.equal(resource.ready('b'),true);assert.equal(resource.ready('a'),false);assert.equal(calls,1);
 await resource.load('b',()=>assert.fail());
 resource.clear();assert.equal(resource.ready('b'),false);
 await assert.rejects(resource.load('b',()=>{throw Error('fixture');}));
 assert.equal(resource.ready('b'),false);await resource.load('b',async()=>{});assert.equal(resource.ready('b'),true);
});
