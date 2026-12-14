import {systemErrors} from '../../src/system-errors.js';
const REPO='easonlin2013927/704-class-system',ENDPOINT=`https://api.github.com/repos/${REPO}/issues`;
const ALLOWED_ORIGINS=['https://easonlin2013927.github.io','https://704-announcement-api.easonlin2013927.workers.dev'];
const MAX_BYTES=2048,DAY=86400000;
const failure=(code,status)=>Object.assign(new Error(code),{supportCode:code,status});
export function validateErrorReport(value,now=Date.now()){
 if(!value||typeof value!=='object'||Array.isArray(value))throw failure('SYS-RPT-006',400);
 const {reportId,errorCode,occurredAt,version,portal}=value;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId||'')||!Object.hasOwn(systemErrors,errorCode))throw failure('SYS-RPT-006',400);
 const time=Date.parse(occurredAt);
 if(typeof occurredAt!=='string'||!Number.isFinite(time)||time>now+300000||time<now-7*DAY)throw failure('SYS-RPT-006',400);
 if(typeof version!=='string'||!/^(?:\d+\.\d+\.\d+(?:[-.][A-Za-z0-9]+)*|dev|unknown)$/.test(version)||version.length>40||!['student','teacher','assistant','admin','unknown'].includes(portal))throw failure('SYS-RPT-006',400);
 const requestId=typeof value.requestId==='string'&&/^[a-f0-9-]{16,64}$/i.test(value.requestId)?value.requestId:'';
 return {reportId:reportId.toLowerCase(),errorCode,occurredAt:new Date(time).toISOString(),requestId,version,portal};
}
export function issueContent(report){
 return {title:`[系統回報] ${report.errorCode} · v${report.version}`,body:[
  '## 自動問題回報',
  '使用者已按下系統錯誤畫面的「回報問題」。本內容由系統自動產生，不代表已確認根因。',
  `- 錯誤代碼：\`${report.errorCode}\``,
  `- 狀態：${systemErrors[report.errorCode].title}`,
  `- 發生時間（UTC）：${report.occurredAt}`,
  `- 前端版本：${report.version}`,
  `- 入口：${report.portal}`,
  `- 參考編號：${report.requestId||'無（未取得 Worker 回應）'}`,
  '- 未附上姓名、帳號、密碼、驗證碼、權杖、表單內容、完整網址、IP 或裝置指紋。',
  '',`[錯誤代碼與排查說明](https://github.com/${REPO}/wiki/System-Error-Codes)`,
  '',`<!-- 704-report:${report.reportId} -->`,
 ].join('\n')};
}
function githubHeaders(token){return {Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'704-system-error-reporter','X-GitHub-Api-Version':'2026-03-10'};}
function issueResult(issue,reused=false){
 if(!Number.isSafeInteger(issue?.number)||issue.number<1||issue.html_url!==`https://github.com/${REPO}/issues/${issue.number}`)throw failure('SYS-RPT-007',502);
 return {issueUrl:issue.html_url,number:issue.number,reused};
}
async function githubFetch(fetchGitHub,url,options){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{return await fetchGitHub(url,{...options,signal:controller.signal,redirect:'manual'});}finally{clearTimeout(timer);}
}
export async function submitErrorReport(storage,report,{token,ipKey='unknown',fetchGitHub=fetch,now=Date.now()}={}){
 if(!token)throw failure('SYS-RPT-001',503);
 report=validateErrorReport(report,now);
 const key='report:'+report.reportId,record=await storage.get(key);
 if(record&&JSON.stringify(record.report)!==JSON.stringify(report))throw failure('SYS-RPT-006',400);
 if(record?.result)return {...record.result,reused:true};
 if(record){
  if(record.lastLookupAt&&record.lastLookupAt>now-10000)return {pending:true,supportCode:'SYS-RPT-008'};
  record.lastLookupAt=now;await storage.put(key,record);
  // A disconnected POST may already have created an issue. Never blindly repeat it.
  const response=await githubFetch(fetchGitHub,ENDPOINT+'?state=all&sort=created&direction=desc&per_page=100&since='+encodeURIComponent(new Date(record.createdAt-60000).toISOString()),{headers:githubHeaders(token)});
  if(!response.ok)throw failure([401,403,404].includes(response.status)?'SYS-RPT-002':'SYS-RPT-004',503);
  const issues=await response.json();
  const found=Array.isArray(issues)&&issues.find(issue=>!issue.pull_request&&issue.body?.includes(`<!-- 704-report:${report.reportId} -->`));
  if(found){const result=issueResult(found,true);await storage.put(key,{...record,result});return result;}
  return {pending:true,supportCode:'SYS-RPT-008'};
 }
 const day=new Date(now).toISOString().slice(0,10);
 let limits=await storage.get('limits');
 if(limits?.day!==day){
  limits={day,total:0,ips:{}};
  for(const [oldKey,oldValue] of await storage.list({prefix:'report:'}))if(oldValue.createdAt<now-7*DAY)await storage.delete(oldKey);
 }
 const ip=limits.ips[ipKey];
 const count=ip?.start>now-600000?ip.count:0;
 if(limits.total>=50||count>=10)throw failure('SYS-RPT-003',429);
 limits.total++;limits.ips[ipKey]={start:count?ip.start:now,count:count+1};
 await storage.put('limits',limits);
 await storage.put(key,{createdAt:now,report});
 let response;
 try{response=await githubFetch(fetchGitHub,ENDPOINT,{method:'POST',headers:githubHeaders(token),body:JSON.stringify(issueContent(report))});}
 catch{return {pending:true,supportCode:'SYS-RPT-008'};}
 if(!response.ok){
  // Only an explicit rejection is safe to retry as a new POST.
  if(response.status>=400&&response.status<500){await storage.delete(key);throw failure(response.status===429||response.headers.get('X-RateLimit-Remaining')==='0'?'SYS-RPT-003':[401,403,404].includes(response.status)?'SYS-RPT-002':'SYS-RPT-004',response.status===429?429:503);}
  return {pending:true,supportCode:'SYS-RPT-008'};
 }
 try{const result=issueResult(await response.json());await storage.put(key,{createdAt:now,report,result});return result;}
 catch{return {pending:true,supportCode:'SYS-RPT-008'};}
}
export class ErrorReportStore{
 constructor(state,env){this.state=state;this.env=env;this.fetchGitHub=fetch;}
 async fetch(request){
  return this.state.blockConcurrencyWhile(async()=>{
   try{
    if(!await this.state.storage.getAlarm?.())await this.state.storage.setAlarm?.(Date.now()+DAY);
    const {report,ipKey}=await request.json();
    const result=await submitErrorReport(this.state.storage,report,{token:this.env.GITHUB_REPORT_TOKEN,ipKey,fetchGitHub:this.fetchGitHub});
    return Response.json(result,{status:result.pending?202:200});
   }catch(error){return Response.json({supportCode:error.supportCode||'SYS-RPT-007'},{status:error.status||503});}
  });
 }
 async alarm(){
  return this.state.blockConcurrencyWhile(async()=>{
   const now=Date.now();let remaining=false;
   for(const [key,value] of await this.state.storage.list({prefix:'report:'})){
    if(value.createdAt<now-7*DAY)await this.state.storage.delete(key);else remaining=true;
   }
   const limits=await this.state.storage.get('limits');
   if(limits?.day!==new Date(now).toISOString().slice(0,10))await this.state.storage.delete('limits');
   if(remaining)await this.state.storage.setAlarm?.(now+DAY);
  });
 }
}
export async function handleErrorReport(request,env){
 const origin=request.headers.get('Origin'),headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'});
 if(ALLOWED_ORIGINS.includes(origin)){headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Methods','POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Content-Type');}
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(!ALLOWED_ORIGINS.includes(origin))return reply(403,{supportCode:'SYS-RPT-006'});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return reply(405,{supportCode:'SYS-RPT-006'});
 if(!env?.GITHUB_REPORT_TOKEN||!env.ERROR_REPORT_STORE)return reply(503,{supportCode:'SYS-RPT-001'});
 if(!request.headers.get('Content-Type')?.startsWith('application/json')||Number(request.headers.get('Content-Length'))>MAX_BYTES)return reply(400,{supportCode:'SYS-RPT-006'});
 try{
  const reader=request.body?.getReader();if(!reader)throw failure('SYS-RPT-006',400);
  const chunks=[];let length=0;
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_BYTES){await reader.cancel();throw failure('SYS-RPT-006',400);}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}
  const report=validateErrorReport(JSON.parse(new TextDecoder().decode(bytes)));
  const secret=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.GITHUB_REPORT_TOKEN),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const digest=await crypto.subtle.sign('HMAC',secret,new TextEncoder().encode(new Date().toISOString().slice(0,10)+'|'+(request.headers.get('CF-Connecting-IP')||'unknown')));
  const ipKey=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  const store=env.ERROR_REPORT_STORE.get(env.ERROR_REPORT_STORE.idFromName('global-v1'));
  const result=await store.fetch(new Request('https://error-reports.internal/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({report,ipKey})}));
  return new Response(result.body,{status:result.status,headers});
 }catch(error){return reply(error.status||(error instanceof SyntaxError?400:503),{supportCode:error.supportCode||(error instanceof SyntaxError?'SYS-RPT-006':'SYS-RPT-007')});}
}
