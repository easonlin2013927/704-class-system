import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {cloud} from './cloud.js';

// Versioned imports create separate in-memory session tokens, including in bundles.
for(const file of (await readdir(new URL('./',import.meta.url))).filter(file=>/\.(js|mjs)$/.test(file))){
 const source=await readFile(new URL(file,import.meta.url),'utf8');
 assert.doesNotMatch(source,/from\s+['"]\.\/cloud\.js\?/,file);
}
const events=[];
globalThis.window={dispatchEvent:event=>events.push(event.type)};
globalThis.CustomEvent=class extends Event{constructor(type,options){super(type);this.detail=options.detail;}};
let rejectLogin=true;
const exchanges=[];
globalThis.fetch=async(url,options)=>{
 if(url.endsWith('/auth/firebase')){exchanges.push(JSON.parse(options.body));return new Response(JSON.stringify(rejectLogin?{message:'Invalid Google token'}:{token:'fixture-token',profile:{id:'student'}}),{status:rejectLogin?401:200});}
 assert.equal(options.headers.Authorization,'Bearer fixture-token');
 return new Response(JSON.stringify({ok:true}));
};
await assert.rejects(cloud.loginFirebase('invalid','student'),/Invalid Google token/);
assert.ok(!events.includes('session-expired'));
rejectLogin=false;
assert.deepEqual(await cloud.loginFirebase('valid','student'),{id:'student'});
assert.deepEqual(await cloud.school('permissions'),{ok:true});
await cloud.bindProvider('google',{token:'google-token',current_password:'fixture-password'});
await cloud.unlinkProvider('google',{current_password:'fixture-password'});
await cloud.bindProvider('github',{token:'github-token',current_password:'fixture-password'});
await cloud.unlinkProvider('github',{current_password:'fixture-password'});
await cloud.loginFirebase('github-token','student',true,'github');
assert.deepEqual(exchanges.at(-1),{token:'github-token',portal:'student',remember:true,provider:'github'});
await cloud.bindProvider('microsoft',{token:'microsoft-token',current_password:'fixture-password'});
await cloud.unlinkProvider('microsoft',{current_password:'fixture-password'});
await cloud.loginFirebase('microsoft-token','teacher',true,'microsoft');
assert.deepEqual(exchanges.at(-1),{token:'microsoft-token',portal:'teacher',remember:true,provider:'microsoft'});
await cloud.loginFirebase('google-token','student',false,'google','captcha-fixture');
assert.deepEqual(exchanges.at(-1),{token:'google-token',portal:'student',remember:false,provider:'google',captchaToken:'captcha-fixture'});
assert.deepEqual(await cloud.school('permissions'),{ok:true},'Provider management must retain the local bearer token');
const controller=new AbortController();
globalThis.fetch=async(url,options)=>{
 assert.ok(url.endsWith('/me'));
 assert.ok(options.signal instanceof AbortSignal,'Session lookup must carry a cancellable request signal');
 assert.equal(options.signal.aborted,false);
 return new Response(JSON.stringify({message:'Session expired'}),{status:401});
};
await assert.rejects(cloud.me(controller.signal),error=>error.status===401&&error.message==='Session expired');
assert.ok(events.includes('session-expired'));
console.log('Shared auth module and Google exchange regression checks passed');
