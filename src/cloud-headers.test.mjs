import test from 'node:test';
import assert from 'node:assert/strict';
import {cloud} from './cloud.js';
test('bodyless reads omit JSON headers; public reads omit bearer while private writes keep identity and JSON',async()=>{
 globalThis.window={dispatchEvent(){}};globalThis.CustomEvent=class extends Event{constructor(type,options){super(type);this.detail=options.detail;}};
 const requests=[];let publicRejected=false;
 globalThis.fetch=async(url,options)=>{
  requests.push({url,options});
  if(url.endsWith('/login'))return Response.json({token:'fixture-token',profile:{id:'fixture'}});
  if(url.endsWith('/public/banner')&&publicRejected)return Response.json({message:'Public unavailable'},{status:401});
  return Response.json({ok:true});
 };
 await cloud.authConfig();assert.equal(requests.at(-1).options.headers['Content-Type'],undefined);assert.equal(requests.at(-1).options.credentials,'include');
 await cloud.login('fixture','password','student');assert.equal(requests.at(-1).options.headers['Content-Type'],'application/json');
 await cloud.publicBanner();assert.equal(requests.at(-1).options.headers.Authorization,undefined);assert.equal(requests.at(-1).options.headers['Content-Type'],undefined);
 await cloud.school('permissions');assert.equal(requests.at(-1).options.headers.Authorization,'Bearer fixture-token');assert.equal(requests.at(-1).options.headers['Content-Type'],undefined);
 await cloud.saveProfile({nickname:'fixture'});assert.equal(requests.at(-1).options.headers['Content-Type'],'application/json');assert.equal(requests.at(-1).options.headers.Authorization,'Bearer fixture-token');
 publicRejected=true;await assert.rejects(cloud.publicBanner(),{status:401});await cloud.school('permissions');assert.equal(requests.at(-1).options.headers.Authorization,'Bearer fixture-token');
});
