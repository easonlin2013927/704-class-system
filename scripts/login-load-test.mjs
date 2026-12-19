import fs from 'node:fs/promises';
import {randomUUID,generateKeyPairSync,sign} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const root=process.env.PERF_WORK;
const remote=process.env.PERF_REMOTE==='1';
if(!root)throw Error('PRIVATE_WORK_REQUIRED');
if(process.env.PERF_PREPARE==='1'){
 const key=generateKeyPairSync('rsa',{modulusLength:2048});
 await fs.writeFile(path.join(root,'public-key.pem'),key.publicKey.export({type:'spki',format:'pem'}));
 await fs.writeFile(path.join(root,'private-key.pem'),key.privateKey.export({type:'pkcs8',format:'pem'}));console.log('FIXTURE_KEYS_READY');process.exit(0);
}
if(process.env.PERF_ISOLATED_FIXTURE!=='1'||!(remote?/^704-perf-db-\d+$/.test(process.env.PGHOST||''):process.env.PGHOST==='127.0.0.1'&&process.env.PGPORT==='17041')||!/^perf704_\d+$/.test(process.env.PGDATABASE||''))throw Error('ISOLATED_FIXTURE_REQUIRED');
const modules=remote?'/app':path.join(process.env.PERF_SOURCE,'server');
const {db}=await import(pathToFileURL(path.join(modules,'db.mjs')));
const {hash}=await import(pathToFileURL(path.join(modules,'password.mjs')));
const base=process.env.PERF_API_URL;
if(!(remote?/^http:\/\/704-perf-api-\d+:7040$/.test(base||''):base==='http://127.0.0.1:17040'))throw Error('FIXTURE_URL_REQUIRED');
const password='fixture-password-'+randomUUID(),accounts=[];
const projectId='class-system-d36d9';
const key={privateKey:await fs.readFile(path.join(root,'private-key.pem'),'utf8')};
const out={scope:'ISOLATED_SYNTHETIC_BACKEND_ONLY',captcha:'mocked; explicit per-scenario delays',oauth:'test-signed proofs and fixture key; no real provider authorization',rounds:[],startedAt:new Date().toISOString()};
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]:null;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function token(account,provider){
 const now=Math.floor(Date.now()/1000)-5,content=[{alg:'RS256',kid:'fixture-key'},{sub:provider+'-uid-'+account.n,aud:projectId,iss:'https://securetoken.google.com/'+projectId,iat:now,auth_time:now,exp:now+3600,email:account.email,email_verified:true,firebase:{sign_in_provider:provider+'.com',identities:{[provider+'.com']:[provider+'-subject-'+account.n]}}}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');
 return content+'.'+sign('RSA-SHA256',Buffer.from(content),key.privateKey).toString('base64url');
}
async function safety(){
 if(remote){const text=await fs.readFile('/proc/meminfo','utf8');if(Number(text.match(/^MemAvailable:\s+(\d+)/m)?.[1]||0)<163840)throw Error('STOP_LOW_HOST_MEMORY');}
 const r=await fetch(base+'/health',{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('FIXTURE_HEALTH_FAILED');
}
async function metrics(start,end){
 let rows=[];try{rows=(await fs.readFile(path.join(root,'server-metrics.jsonl'),'utf8')).trim().split('\n').map(x=>JSON.parse(x)).filter(x=>x.at>=start&&x.at<=end);}catch{}
 return {maxRssMiB:rows.length?Math.max(...rows.map(x=>x.rss))/1024**2:null,maxPoolWaiting:rows.length?Math.max(...rows.map(x=>x.poolWaiting)):null,maxEventLoopDelayMs:rows.length?Math.max(...rows.map(x=>x.loopMaxMs)):null};
}
async function round(provider,n,{sameIp=false,reset=true,delay=0,label=provider+'-'+n}={}){
 await safety();if(reset)await db.query('delete from account_email_limits704');
 const proofs=new Map(provider==='password'?[]:accounts.slice(0,n).map(account=>[account.id,token(account,provider)]));
 const start=Date.now(),probeTimes=[],codes={},errors={},successful=[];let wrongAccount=0,finished=false;
 const probe=(async()=>{while(!finished){const t=Date.now();try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(5000)});await r.text();probeTimes.push({ms:Date.now()-t,status:r.status});}catch{probeTimes.push({ms:Date.now()-t,status:0});}await pause(300);}})();
 const results=await Promise.all(accounts.slice(0,n).map(async account=>{
  const t=Date.now();try{
   const body={portal:'student',remember:false,captchaToken:`fixture-captcha-${delay}-${randomUUID()}`,...(provider==='password'?{email:account.email,password}:{provider,token:proofs.get(account.id)})};
   const r=await fetch(base+(provider==='password'?'/login':'/auth/firebase'),{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://easonlin2013927.github.io','cf-connecting-ip':sameIp?'198.51.100.42':'192.0.2.'+(account.n+1)},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
   const data=await r.json();codes[r.status]=(codes[r.status]||0)+1;
   if(r.ok){if(data.profile?.id!==account.id)wrongAccount++;successful.push(Date.now()-t);}else errors[data.code||data.message||'UNKNOWN']=(errors[data.code||data.message||'UNKNOWN']||0)+1;
   return Date.now()-t;
  }catch(e){codes.network=(codes.network||0)+1;return Date.now()-t;}
 }));
 finished=true;await probe;const end=Date.now();
 const item={label,provider,concurrent:n,sameIp,simulatedCaptchaDelayMs:delay,elapsedMs:end-start,codes,errors,wrongAccount,p50Ms:percentile(results,.5),p95Ms:percentile(results,.95),p99Ms:percentile(results,.99),maxMs:Math.max(...results),successfulP95Ms:percentile(successful,.95),health:{samples:probeTimes.length,p95Ms:percentile(probeTimes.map(x=>x.ms),.95),failures:probeTimes.filter(x=>x.status!==200).length},...await metrics(start,end)};
 item.startedAt=start;item.finishedAt=end;out.rounds.push(item);await fs.writeFile(path.join(root,'results.json'),JSON.stringify(out,null,2));console.log(JSON.stringify(item));await pause(800);
}
try{
 await db.query('select 1');
 for(let i=0;i<100;i++){
  const account={id:randomUUID(),n:i,email:'user'+i+'@fixture.invalid'};accounts.push(account);
  await db.query("insert into accounts704(id,role,email,display_name,password_hash,must_change_password,must_add_email) values($1,'student',$2,$3,$4,false,false)",[account.id,account.email,'Fixture '+i,await hash(password)]);
  for(const provider of ['google','github','microsoft'])await db.query('insert into account_login_providers704(id,account_id,provider,subject,firebase_user_id,email) values($1,$2,$3,$4,$5,$6)',[randomUUID(),account.id,provider,provider+'-subject-'+i,provider+'-uid-'+i,account.email]);
 }
 console.log('FIXTURE_ACCOUNTS_READY');
 for(const provider of ['password','google','github','microsoft'])for(const n of [5,10,20,44])await round(provider,n);
 await round('password',44,{sameIp:true,label:'shared-ip-first-44'});
 await round('password',44,{sameIp:true,reset:false,label:'shared-ip-second-44'});
 await round('google',44,{delay:300,label:'google-44-with-300ms-captcha'});
 await round('password',80,{label:'overload-80'});
 await round('password',100,{label:'overload-100'});
 const summary=await db.query('select count(*)::int as sessions from sessions704');out.syntheticSessions=summary.rows[0].sessions;out.finishedAt=new Date().toISOString();
 await fs.writeFile(path.join(root,'results.json'),JSON.stringify(out,null,2));console.log('PERF_BASELINE_COMPLETE');
}catch(error){out.stopped=error.message;await fs.writeFile(path.join(root,'results.json'),JSON.stringify(out,null,2));console.error('PERF_BASELINE_STOPPED',error.message);process.exitCode=1;}
finally{await db.end();}
