import {isDeviceNotificationPath,deviceNotificationsMessage} from './device-notifications.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {createRecaptcha} from './recaptcha.mjs';
import {portalAcceptsRole} from './login-portals.mjs';
import {PGlite} from '@electric-sql/pglite';
import {createMaintenance,maintenanceSchema} from './maintenance.mjs';

const settings={siteKey:'public-site-key',secretKey:'private-secret-key',hostnames:'easonlin2013927.github.io'};
function fixture(result={success:true,hostname:settings.hostnames}){
 const calls=[];
 const captcha=createRecaptcha({...settings,fetchImpl:async(url,options)=>{
  calls.push({url,options});return {status:200,json:async()=>result};
 }});
 return {captcha,calls};
}

test('both absent keys preserve login without contacting Google',async()=>{
 const captcha=createRecaptcha({siteKey:'',secretKey:'',fetchImpl:()=>assert.fail('unexpected network call')});
 assert.deepEqual(captcha.config(),{enabled:false,siteKey:''});
 await captcha.verify();
});

test('public config exposes site key only and valid proof uses server secret',async t=>{
 const {captcha,calls}=fixture();
 assert.deepEqual(captcha.config(),{enabled:true,siteKey:settings.siteKey});
 const timeout=AbortSignal.timeout;
 t.mock.method(AbortSignal,'timeout',milliseconds=>{assert.equal(milliseconds,8000);return timeout(milliseconds);});
 await captcha.verify('valid-proof');
 assert.equal(calls.length,1);
 const {url,options}=calls[0];
 assert.equal(url,'https://www.google.com/recaptcha/api/siteverify');
 assert.equal(options.method,'POST');
 assert.ok(options.signal instanceof AbortSignal);
 assert.ok(options.body instanceof URLSearchParams);
 assert.deepEqual([...options.body],[['secret',settings.secretKey],['response','valid-proof']]);
});

test('missing, non-string and oversized proofs fail before network',async()=>{
 for(const token of [undefined,null,{},12,'','   ','x'.repeat(8193)]){
  const {captcha,calls}=fixture();
  await assert.rejects(captcha.verify(token),{status:400});
  assert.equal(calls.length,0);
 }
});

test('Google must return boolean success true',async()=>{
 for(const result of [{success:false},{success:'true',hostname:settings.hostnames},{hostname:settings.hostnames}]){
  await assert.rejects(fixture(result).captcha.verify('forged-proof'),{status:400});
 }
});

test('expired or replayed proof is rechecked with Google and rejected',async()=>{
 let calls=0;
 const captcha=createRecaptcha({...settings,fetchImpl:async()=>({status:200,json:async()=>++calls===1?
  {success:true,hostname:settings.hostnames}:{success:false,'error-codes':['timeout-or-duplicate']}})});
 await captcha.verify('single-use-proof');
 await assert.rejects(captcha.verify('single-use-proof'),{status:400});
 assert.equal(calls,2);
});

test('hostname requires exact server whitelist match',async()=>{
 for(const hostname of [undefined,'evil.example','sub.easonlin2013927.github.io','easonlin2013927.github.io.evil.example','EASONLIN2013927.GITHUB.IO']){
  await assert.rejects(fixture({success:true,hostname}).captcha.verify('proof'),{status:400});
 }
 const captcha=createRecaptcha({...settings,hostnames:'easonlin2013927.github.io, localhost',fetchImpl:async()=>({status:200,json:async()=>({success:true,hostname:'localhost'})})});
 await captcha.verify('proof');
});

test('partial keys and malformed hostname config fail closed without leaking secrets',async()=>{
 for(const overrides of [{siteKey:''},{secretKey:''},...['','*','https://example.com','example.com:443','example.com/path','example.com,','-example.com','example..com'].map(hostnames=>({hostnames}))]){
  const captcha=createRecaptcha({...settings,...overrides,fetchImpl:()=>assert.fail('unexpected network call')});
  assert.equal(captcha.config().enabled,true);
  assert.equal(JSON.stringify(captcha.config()).includes(settings.secretKey),false);
  await assert.rejects(captcha.verify('proof'),error=>error.status===503&&!error.message.includes(settings.secretKey));
 }
});

test('Google service, transport, timeout and JSON failures fail closed',async()=>{
 for(const fetchImpl of [
  async()=>{throw Error(settings.secretKey);},
  async()=>{throw new DOMException('timeout','TimeoutError');},
  async()=>({status:503,json:async()=>({})}),
  async()=>({status:201,json:async()=>({success:true,hostname:settings.hostnames})}),
  async()=>({status:200,json:async()=>{throw SyntaxError('not JSON');}}),
  async()=>({status:200,json:async()=>null}),
  async()=>({status:200,json:async()=>[]}),
  async()=>({status:200,json:async()=>({success:false,'error-codes':['invalid-input-secret']})})
 ]){
  const captcha=createRecaptcha({...settings,fetchImpl});
  await assert.rejects(captcha.verify('proof'),error=>error.status===503&&!error.message.includes(settings.secretKey));
 }
});

const serverSource=await readFile(new URL('./index.mjs',import.meta.url),'utf8');
const handlerSource=serverSource.slice(serverSource.indexOf('const server = createServer('),serverSource.indexOf('server.requestTimeout='))+'\nserver;';
function routeFixture(captcha,maintenance={assertAccess:async()=>{}},role='student',exists=true){
 const events=[],account={id:'account_1',role,password_hash:'hash'};
 const handler=runInNewContext(handlerSource,{
  createServer:callback=>callback,URL,console,AbortController,portalAcceptsRole,origin:'https://app.example',body:async req=>req.data,
  loginAdmission:{run:action=>action()},passwordAdmission:{run:action=>action()},loginMetrics:{span:(_,action)=>action()},
  assertLoginAccess:role=>maintenance.assertAccess(role),completeLogin:async()=>{},
  runLoginRequest:(_response,action)=>action(new AbortController().signal),
  commitLoginSession:async options=>{events.push('account','session');return options.account;},
  recoveryBusy:()=>false,trackRequest:()=>{},ticketStatus:async()=>null,isDeviceNotificationPath,deviceNotificationsMessage,
  fail:(status,message,code)=>{throw Object.assign(new Error(message),{status,code});},
  recaptcha:{config:()=>captcha.config(),verify:async token=>{events.push('captcha');await captcha.verify(token);}},
  firebaseAuth:{config:()=>({firebase:{enabled:true}}),login:async()=>{events.push('firebase');return {account};},validateLocal:async()=>{}},
  permissionsFor:async()=>({}),
  db:{query:async sql=>{events.push(sql.startsWith('select')?'account':'session');return {rows:exists?[account]:[]};}},
  verify:async()=>{events.push('password');return true;},limitLogin:async()=>{},loginSource:()=> 'fixture',
  verifyLoginPassword:async()=>{events.push('password');return true;},
  maintenance,
  randomBytes:()=>({toString:()=> 'session-token'}),digest:value=>value,profile:value=>({id:value.id}),serveProfileFile:async()=>false
 });
 async function request(path,method='POST',data={email:'student@example.com',password:'password',portal:'student',captchaToken:'proof'}){
  let status,result;
  await handler({url:path,method,headers:{},data},{once:()=>{},setHeader:()=>{},writeHead:value=>{status=value;},end:value=>{result=JSON.parse(value);}});
  return {status,result};
 }
 return {request,events};
}

test('both login routes reject proof before password, Firebase or session work',async()=>{
 for(const path of ['/login','/auth/firebase']){
  const {request,events}=routeFixture(fixture({success:false}).captcha);
  assert.equal((await request(path)).status,400);
  assert.deepEqual(events,['captcha']);
 }
});

test('an unknown account still performs password work after proof and cannot create a session',async()=>{
 const {request,events}=routeFixture(fixture().captcha,undefined,'student',false);
 assert.equal((await request('/login')).status,401);
 assert.deepEqual(events,['captcha','account','password']);
});

test('both login routes require successful proof before creating session',async()=>{
 for(const [path,expected] of [['/login',['captcha','account','password','account','session']],['/auth/firebase',['captcha','firebase','account','session']]]){
  const {request,events}=routeFixture(fixture().captcha);
  assert.equal((await request(path)).status,200);
  assert.deepEqual(events,expected);
 }
 const {request}=routeFixture(fixture().captcha);
 assert.deepEqual((await request('/public/auth-config','GET')).result,{firebase:{enabled:true},recaptcha:{enabled:true,siteKey:settings.siteKey}});
});

test('maintenance rejects password, provider and restored sessions while preserving admin access',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(maintenanceSchema);
  const maintenance=createMaintenance(pg);
  await maintenance.settings({role:'admin'},'PUT',{enabled:true});
  for(const role of ['student','teacher','assistant']){
   for(const path of ['/login','/auth/firebase','/me']){
    const {request,events}=routeFixture(fixture().captcha,maintenance,role);
    const result=await request(path,path==='/me'?'GET':'POST',{email:'fixture',password:'password',portal:role,captchaToken:'proof'});
    assert.equal(result.status,503);
    assert.equal(result.result.code,'SYSTEM_MAINTENANCE');
    assert.ok(!events.includes('session'));
   }
   const forged=routeFixture(fixture().captcha,maintenance,role);
   assert.equal((await forged.request('/login','POST',{email:'fixture',password:'password',portal:'admin',captchaToken:'proof'})).status,403);
   assert.equal((await forged.request('/auth/firebase','POST',{portal:'admin',captchaToken:'proof'})).status,503);
   assert.equal((await forged.request('/settings/maintenance','PUT',{enabled:false})).status,403);
  }
  for(const path of ['/login','/auth/firebase']){
   const {request}=routeFixture(fixture().captcha,maintenance,'admin');
   assert.equal((await request(path,'POST',{email:'fixture',password:'password',portal:'admin',captchaToken:'proof'})).status,200);
  }
  const admin=routeFixture(fixture().captcha,maintenance,'admin');
  assert.equal((await admin.request('/me','GET')).status,200);
  assert.equal((await admin.request('/public/banner','GET')).result.maintenance.enabled,true);
  assert.equal((await admin.request('/settings/maintenance','PUT',{enabled:false})).status,200);
  assert.equal((await routeFixture(fixture().captcha,maintenance).request('/login')).status,200);
 }finally{await pg.close();}
});
