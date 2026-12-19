import {codeForStatus,errorDocument,systemErrors} from '../../src/system-errors.js';
import {handleErrorReport} from './error-reports.mjs';
import packageData from '../../package.json' with {type:'json'};
import {readSchedule,maintenanceResult,maintenanceBlocked,adminOperations} from './operations.mjs';
import {mergeMaintenance} from '../monitor/control.mjs';
export {ErrorReportStore} from './error-reports.mjs';
const UPSTREAM='https://api704.easonlin2013927.dpdns.org';
const ORIGIN='https://easonlin2013927.github.io';
const MAX_BODY=4*1024*1024;
const METHODS=['GET','POST','PUT','PATCH','DELETE','OPTIONS'];
const ID='[0-9a-fA-F-]{36}';
const paths=new RegExp(`^(?:/(?:health|login|logout|me)|/account/(?:password|security-code/request|providers(?:/(?:google|github|microsoft))?)|/auth/firebase|/auth/email/(?:verify-confirm|password-reset/(?:request|confirm|code/(?:verify|confirm)))|/public/(?:banner|auth-config)|/settings/(?:banner|marquee|maintenance|operations(?:/(?:test-email|maintenance-notice|retry-notifications|check))?)|/admin/(?:accounts(?:/${ID})?|status|login-performance)|/(?:announcements|countdowns)(?:/${ID}(?:/comments(?:/${ID})?)?)?|/school/[a-z-]+(?:/${ID}(?:/(?:check|messages|members|leave|report|download|replies|remind|upload|validate|commit))?)?)$`);
function responseHeaders(origin){const h=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin','Content-Type':'application/json; charset=utf-8'});if(origin===ORIGIN){h.set('Access-Control-Allow-Origin',ORIGIN);h.set('Access-Control-Allow-Credentials','true');h.set('Access-Control-Allow-Methods',METHODS.join(', '));h.set('Access-Control-Allow-Headers','Content-Type, Authorization, X-704-Restore-Token');h.set('Access-Control-Expose-Headers','Content-Disposition, Content-Length');h.set('Access-Control-Max-Age','600');}return h;}
function error(status,message,headers,code='SYS-API-001',request){
 const requestId=headers.get('X-704-Request-ID');
 headers.set('X-704-Error-Code',code);
 if(request?.headers.get('Accept')?.includes('text/html')){
  headers.set('Content-Type','text/html; charset=utf-8');
  headers.set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src https://704-announcement-api.easonlin2013927.workers.dev; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  headers.set('Referrer-Policy','no-referrer');
  return new Response(errorDocument(code,{requestId,version:packageData.version}),{status,headers});
 }
 return new Response(JSON.stringify({message,code,supportCode:code,requestId}),{status,headers});
}
async function readBody(request){
 if(Number(request.headers.get('content-length'))>MAX_BODY)throw Object.assign(new Error('內容過長'),{status:413});
 if(!request.body)return undefined;
 const reader=request.body.getReader(),chunks=[];let length=0;
 while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_BODY){await reader.cancel();throw Object.assign(new Error('內容過長'),{status:413});}chunks.push(value);}
 const body=new Uint8Array(length);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}return body;
}
export async function proxyRequest(request,{fetchUpstream=fetch,env={}}={}){
 if(new URL(request.url).pathname==='/public/error-reports')return handleErrorReport(request,env);
 const origin=request.headers.get('origin'),headers=responseHeaders(origin);
 headers.set('X-704-Request-ID',crypto.randomUUID());
 headers.set('Access-Control-Expose-Headers','Content-Disposition, Content-Length, X-704-Request-ID, X-704-Error-Code, Retry-After');
 const fail=(status,code,message=systemErrors[code]?.message)=>error(status,message,headers,code,request);
 if(origin&&origin!==ORIGIN)return fail(403,'SYS-REQ-002','來源不被允許');
 const url=new URL(request.url);
 if(/^\/school\/(?:push-key|push-subscription|broadcast-latest|broadcasts(?:\/(?:latest|[0-9a-f-]{36}))?)$/i.test(url.pathname))return new Response(JSON.stringify({message:'裝置通知已停用，請使用電子郵件通知'}),{status:410,headers});
 if(!paths.test(url.pathname))return fail(404,'SYS-REQ-003','找不到此功能');
 if(!METHODS.includes(request.method))return fail(405,'SYS-REQ-004','不支援此方法');
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 const upstreamHeaders=new Headers();
 if(request.headers.has('CF-Connecting-IP'))upstreamHeaders.set('CF-Connecting-IP',request.headers.get('CF-Connecting-IP'));
 for(const key of ['Authorization','Content-Type','X-704-Restore-Token'])if(request.headers.has(key))upstreamHeaders.set(key,request.headers.get(key));
 const cookie=request.headers.get('Cookie')||'';const session=cookie.match(/(?:^|;\s*)__Host-704session=([0-9a-f]{64})(?:;|$)/)?.[1];
 if(!upstreamHeaders.has('Authorization')&&session)upstreamHeaders.set('Authorization','Bearer '+session);
 if(origin)upstreamHeaders.set('Origin',origin);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
 try{
  if(url.pathname.startsWith('/settings/operations'))return await adminOperations(request,env,upstreamHeaders,headers,{fetchUpstream});
  const body=['GET','HEAD'].includes(request.method)?undefined:await readBody(request);
  let portal;try{if(body)portal=JSON.parse(new TextDecoder().decode(body)).portal;}catch{}
  let schedule=null,operationsUnavailable=false;
  if(['/public/banner','/login','/auth/firebase'].includes(url.pathname)||url.pathname==='/me'&&request.method==='GET'){
   try{schedule=await readSchedule(env);}catch{
    operationsUnavailable=true;
    if(!(['/login','/auth/firebase'].includes(url.pathname)&&portal==='admin')&&url.pathname!=='/me')return fail(503,'SYS-API-005');
   }
  }
  if(schedule?.active&&url.pathname==='/public/banner')return new Response(JSON.stringify(maintenanceResult(schedule)),{status:200,headers});
  if(schedule?.active&&['/login','/auth/firebase'].includes(url.pathname)){
   if(portal!=='admin')return maintenanceBlocked(schedule,headers);
  }
  const target=new URL(url.pathname+url.search,UPSTREAM);
  const upstream=await fetchUpstream(target.href,{method:request.method,headers:upstreamHeaders,body,redirect:'manual',signal:controller.signal,cf:{cacheTtl:0,cacheEverything:false}});
  if(upstream.status>=300&&upstream.status<400)return fail(502,'SYS-HOST-006');
  const fileDownload=request.method==='GET'&&(new RegExp(`^/school/(?:(?:chat-)?attachments|profile-files)/${ID}$`).test(url.pathname)||new RegExp(`^/school/backups/${ID}/download$`).test(url.pathname));
  if(fileDownload&&upstream.ok){if(upstream.headers.get('content-type')?.includes('text/html'))return fail(502,'SYS-HOST-007');headers.set('Content-Type',upstream.headers.get('content-type')||'application/octet-stream');for(const key of ['Content-Disposition','Content-Length'])if(upstream.headers.has(key))headers.set(key,upstream.headers.get(key));return new Response(upstream.body,{status:upstream.status,headers});}
  if(!upstream.headers.get('content-type')?.includes('application/json'))return fail(502,upstream.status>=500||[403,429].includes(upstream.status)?codeForStatus(upstream.status):upstream.headers.get('content-type')?.includes('text/html')?'SYS-HOST-007':'SYS-HOST-008');
  let result;
  try{result=await upstream.json();}catch(cause){if(controller.signal.aborted)throw cause;return fail(502,upstream.status>=500?codeForStatus(upstream.status):'SYS-API-003');}
  if(!result||typeof result!=='object')return fail(502,'SYS-API-004');
  if(upstream.ok&&url.pathname==='/public/banner')result.maintenance=mergeMaintenance(result.maintenance,schedule);
  if(upstream.ok&&url.pathname==='/me'&&request.method==='GET'&&schedule?.active&&result.role!=='admin')return maintenanceBlocked(schedule,headers);
  if(upstream.ok&&url.pathname==='/me'&&request.method==='GET'&&operationsUnavailable&&result.role!=='admin')return fail(503,'SYS-API-005');
  if(upstream.status===503&&result.code==='LOGIN_BUSY'){
   headers.set('Retry-After','3');return new Response(JSON.stringify({code:'LOGIN_BUSY',message:'目前登入人數較多，請稍候再試。',retryAfter:3}),{status:503,headers});
  }
  if(upstream.status>=500&&result.code!=='SYSTEM_MAINTENANCE')return fail(upstream.status<=599?upstream.status:502,codeForStatus(upstream.status));
  if(['/login','/account/password','/auth/firebase'].includes(url.pathname)&&upstream.ok){if(/^[0-9a-f]{64}$/.test(result.token||'')){headers.append('Set-Cookie','__Host-704session=; Path=/; Secure; HttpOnly; SameSite=None; Max-Age=0');headers.append('Set-Cookie',`__Host-704session=${result.token}; Path=/; Secure; HttpOnly; SameSite=None; Partitioned${result.remembered?'; Max-Age=34560000':''}`);}return new Response(JSON.stringify(result),{status:upstream.status,headers});}
  if(url.pathname==='/logout'){headers.append('Set-Cookie','__Host-704session=; Path=/; Secure; HttpOnly; SameSite=None; Partitioned; Max-Age=0');headers.append('Set-Cookie','__Host-704session=; Path=/; Secure; HttpOnly; SameSite=None; Max-Age=0');}
  return new Response(JSON.stringify(result),{status:upstream.status,headers});
 }catch(e){return e.status===413?fail(413,'SYS-REQ-005','內容過長'):fail(controller.signal.aborted?504:502,controller.signal.aborted?'SYS-HOST-020':'SYS-HOST-005');}
 finally{clearTimeout(timeout);}
}
export default {fetch(request,env){return proxyRequest(request,{env});}};

export function isAllowedApiPath(path){return paths.test(path);}
