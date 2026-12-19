// Run only after login-load-test in its disposable internal-network fixture.
import fs from 'node:fs/promises';
import {randomUUID,sign} from 'node:crypto';
const root=process.env.PERF_WORK,base=process.env.PERF_API_URL;
if(process.env.PERF_ISOLATED_FIXTURE!=='1'||!/^704-perf-db-\d+$/.test(process.env.PGHOST||'')||!/^perf704_\d+$/.test(process.env.PGDATABASE||'')||!/^http:\/\/704-perf-api-\d+:7040$/.test(base||'')||root!=='/perf')throw Error('ISOLATED_FIXTURE_REQUIRED');
const {db}=await import('/app/db.mjs');
const key=await fs.readFile(root+'/private-key.pem','utf8'),rows=[];
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function proof(n){const now=Math.floor(Date.now()/1000)-5;const content=[{alg:'RS256',kid:'fixture-key'},{sub:'google-uid-'+n,aud:'class-system-d36d9',iss:'https://securetoken.google.com/class-system-d36d9',iat:now,auth_time:now,exp:now+3600,email:'user'+n+'@fixture.invalid',email_verified:true,firebase:{sign_in_provider:'google.com',identities:{'google.com':['google-subject-'+n]}}}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');return content+'.'+sign('RSA-SHA256',Buffer.from(content),key).toString('base64url');}
async function login(n,{delay=0,signal,portal='student'}={}){
 try{const response=await fetch(base+'/auth/firebase',{method:'POST',signal,headers:{Origin:'https://easonlin2013927.github.io','Content-Type':'application/json','cf-connecting-ip':'192.0.2.'+(n+1)},body:JSON.stringify({portal,provider:'google',token:proof(n),captchaToken:'fixture-captcha-'+delay+'-'+randomUUID()})});return {status:response.status,...await response.json()};}catch(error){return {status:0,code:error.name};}
}
const sessions=async()=>Number((await db.query('select count(*) as n from sessions704')).rows[0].n);
function check(condition,name,details={}){rows.push({name,passed:condition,...details});if(!condition)throw Error('FAILED_'+name);}
try{
 for(const kind of ['manual','schedule']){
  const before=await sessions();const pending=Promise.all(Array.from({length:44},(_,n)=>login(n,{delay:500})));
  await pause(75);
  if(kind==='manual')await db.query('update system_maintenance704 set enabled=true where id=1');else await fs.writeFile(root+'/schedule-active','1');
  const results=await pending;check(results.every(r=>r.status===503&&r.code==='SYSTEM_MAINTENANCE'),kind+'-while-queued',{blocked:results.length});
  check(await sessions()===before,kind+'-creates-no-sessions');
  await db.query('update system_maintenance704 set enabled=false where id=1');await fs.rm(root+'/schedule-active',{force:true});
 }
 const before=await sessions(),controllers=Array.from({length:44},()=>new AbortController());
 const pending=Promise.all(controllers.map((controller,n)=>login(n,{delay:500,signal:controller.signal})));
 await pause(75);controllers.slice(24).forEach(c=>c.abort());const results=await pending;await pause(900);
 check(results.slice(0,24).every(r=>r.status===200),'remaining-logins-succeed');
 check(await sessions()-before===24,'cancelled-logins-create-no-sessions',{created:await sessions()-before});
 const student=results[0];const forbidden=await fetch(base+'/admin/login-performance',{headers:{Authorization:'Bearer '+student.token}});check(forbidden.status===403,'metrics-admin-only');
 await db.query("update accounts704 set role='admin' where email='user99@fixture.invalid'");
 await db.query('update system_maintenance704 set enabled=true where id=1');await fs.writeFile(root+'/schedule-active','1');
 const admin=await login(99,{portal:'admin'});check(admin.status===200,'admin-login-during-maintenance');
 const metrics=await fetch(base+'/admin/login-performance',{headers:{Authorization:'Bearer '+admin.token}});const value=await metrics.json();check(metrics.status===200&&value.admission.active===0&&value.admission.queued===0,'queues-drained');
}finally{
 await db.query('update system_maintenance704 set enabled=false where id=1');await fs.rm(root+'/schedule-active',{force:true});
 await fs.writeFile(root+'/scenario-results.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows));await db.end();
}
