import fs from 'node:fs';
import {monitorEventLoopDelay} from 'node:perf_hooks';
if(process.env.PERF_ISOLATED_FIXTURE!=='1'||!/^704-perf-db-\d+$/.test(process.env.PGHOST||''))throw Error('ISOLATED_FIXTURE_REQUIRED');
const publicKey=fs.readFileSync('/perf/public-key.pem','utf8'),used=new Set();
globalThis.fetch=async (url,options={})=>{
 if(String(url)==='https://704-operations-monitor.easonlin2013927.workers.dev/schedule')return Response.json({active:fs.existsSync('/perf/schedule-active')});
 if(String(url)==='https://www.google.com/recaptcha/api/siteverify'){
  const token=new URLSearchParams(options.body).get('response')||'',delay=Number(token.match(/^fixture-captcha-(\d+)-/)?.[1]||0);
  const valid=token.startsWith('fixture-captcha-')&&!used.has(token)&&delay<=1000;used.add(token);
  if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
  return new Response(JSON.stringify({success:valid,hostname:'fixture.invalid'}),{headers:{'Content-Type':'application/json'}});
 }
 if(String(url)==='https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com')return new Response(JSON.stringify({'fixture-key':publicKey}),{headers:{'Content-Type':'application/json','Cache-Control':'max-age=3600'}});
 throw Error('EXTERNAL_NETWORK_DISABLED_IN_FIXTURE');
};
const {db}=await import('/app/db.mjs');
const loop=monitorEventLoopDelay({resolution:20});loop.enable();
setInterval(()=>{
 fs.appendFileSync('/perf/server-metrics.jsonl',JSON.stringify({at:Date.now(),rss:process.memoryUsage().rss,poolWaiting:db.waitingCount,poolTotal:db.totalCount,loopMaxMs:loop.max/1e6})+'\n');loop.reset();
},250).unref();
