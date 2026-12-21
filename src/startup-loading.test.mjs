import test from 'node:test';
import assert from 'node:assert/strict';
import {cloud} from './cloud.js';
test('today startup omits home requests while still delivering access and account requirements',async()=>{
 const called=[];cloud.school=async path=>{called.push(path);return path==='permissions'?{permissions:{homework:true}}:[];};
 cloud.list=async()=>{called.push('announcements');return [];};cloud.countdowns=async()=>{called.push('countdowns');return [];};
 let ready=false;const result=await cloud.loginData({},()=>ready=true,undefined,{includeHome:false});
 assert.equal(ready,true);assert.deepEqual(called,['permissions','preferences','mailboxes']);
 assert.deepEqual(result.announcements,[]);assert.deepEqual(result.countdowns,[]);assert.equal(result.homeIncluded,false);
});
