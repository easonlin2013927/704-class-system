import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareLogin} from './login-preparation.js';

test('maintenance blocks verification preparation for all non-admin portals',async()=>{
  for(const role of ['student','teacher','assistant','admin']){
    const requests=[],prepared=[];
    const result=await prepareLogin(role,{
      loadBanner:async()=>{requests.push('banner');return {maintenance:{enabled:true}};},
      loadConfig:async()=>{requests.push('config');return {recaptcha:{enabled:true}};},
      preloadCaptcha:config=>prepared.push(config),
    });
    await Promise.resolve();
    assert.equal(result.banner.maintenance.enabled,true);
    assert.equal(prepared.length,role==='admin'?1:0);
    assert.equal(requests.length,2);
  }
});

test('config starts concurrently but verification waits for maintenance status',async()=>{
  let resolveBanner;
  const events=[];
  const result=prepareLogin('student',{
    loadBanner:()=>new Promise(resolve=>{resolveBanner=resolve;events.push('banner');}),
    loadConfig:async()=>{events.push('config');return {recaptcha:{enabled:true}};},
    preloadCaptcha:()=>events.push('sdk'),
  });
  await Promise.resolve();
  assert.deepEqual(events,['config','banner']);
  resolveBanner({maintenance:{enabled:false}});
  await result;
  await Promise.resolve();
  assert.deepEqual(events,['config','banner','sdk']);
});

test('unavailable status never starts verification and configuration errors remain retryable',async()=>{
  let prepared=false;
  await assert.rejects(prepareLogin('student',{
    loadBanner:async()=>{throw Error('offline');},
    loadConfig:async()=>({}),
    preloadCaptcha:()=>{prepared=true;},
  }),/offline/);
  assert.equal(prepared,false);
  const result=await prepareLogin('admin',{
    loadBanner:async()=>({}),
    loadConfig:async()=>{throw Error('config unavailable');},
    preloadCaptcha:()=>{prepared=true;},
  });
  await assert.rejects(result.config,/config unavailable/);
  assert.equal(prepared,false);
});

test('admin login remains available when the public banner fails',async()=>{
  let prepared=false;
  const result=await prepareLogin('admin',{
    loadBanner:async()=>{throw Error('banner unavailable');},
    loadConfig:async()=>({recaptcha:{enabled:true}}),
    preloadCaptcha:()=>{prepared=true;},
  });
  await Promise.resolve();
  assert.deepEqual(result.banner,{});
  assert.equal(prepared,true);
});
