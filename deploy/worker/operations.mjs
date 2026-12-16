import {mergeMaintenance} from '../monitor/control.mjs';
const UPSTREAM='https://api704.easonlin2013927.dpdns.org';
export async function boundedOperation(action,timeoutMs=5000){
 const controller=new AbortController();let timer;
 try{return await Promise.race([action(controller.signal),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Operations timeout'));},timeoutMs);})]);}finally{clearTimeout(timer);}
}
export async function readSchedule(env){
 if(!env.OPERATIONS_SERVICE)return null;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
 try{
  const response=await Promise.race([env.OPERATIONS_SERVICE.fetch(new Request('https://operations.internal/schedule',{signal:controller.signal})),new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('Timeout')),{once:true}))]);
  if(!response.ok)throw Error('Unavailable');return await response.json();
 }
 finally{clearTimeout(timer);}
}
export function maintenanceResult(plan){return {enabled:false,content:'',marqueeEnabled:false,marquee:'',maintenance:mergeMaintenance({enabled:false},plan)};}
export function maintenanceBlocked(plan,headers){return new Response(JSON.stringify({code:'SYSTEM_MAINTENANCE',message:'目前系統檢修中，請稍後再試',maintenance:mergeMaintenance({enabled:false},plan)}),{status:503,headers});}
export async function adminOperations(request,env,authHeaders,headers,{fetchUpstream=fetch}={}){
 if(!env.OPERATIONS_SERVICE||!env.OPERATIONS_BRIDGE_TOKEN)return new Response(JSON.stringify({message:'外部監測服務尚未設定'}),{status:503,headers});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 let profile;
 try{const response=await fetchUpstream(UPSTREAM+'/me',{headers:authHeaders,redirect:'manual',signal:controller.signal,cf:{cacheTtl:0,cacheEverything:false}});if(!response.ok)return new Response(JSON.stringify({message:response.status===401?'登入已失效':'無法確認管理員權限'}),{status:response.status===401?401:403,headers});profile=await response.json();}
 catch{return new Response(JSON.stringify({message:'無法確認管理員權限'}),{status:503,headers});}
 finally{clearTimeout(timer);}
 if(profile?.role!=='admin')return new Response(JSON.stringify({message:'只有管理員可以設定外部監測與檢修排程'}),{status:403,headers});
 if(profile.must_change_password||profile.must_add_email||profile.must_change_email)return new Response(JSON.stringify({message:'請先完成帳號安全設定',code:'PASSWORD_CHANGE_REQUIRED'}),{status:403,headers});
 const path=new URL(request.url).pathname;
 if(path==='/settings/operations/maintenance-notice'){
  if(request.method!=='POST')return new Response(JSON.stringify({message:'不支援此方法'}),{status:405,headers});
  try{const schedule=await readSchedule(env);const noticeHeaders=new Headers(authHeaders);noticeHeaders.set('Content-Type','application/json');const result=await boundedOperation(signal=>fetchUpstream(UPSTREAM+'/school/maintenance-notices',{method:'POST',headers:noticeHeaders,body:JSON.stringify({schedule}),redirect:'manual',signal}));if(!result.headers.get('Content-Type')?.includes('application/json'))throw Error('Unexpected response');return new Response(result.body,{status:result.status,headers});}
  catch{return new Response(JSON.stringify({message:'目前無法確認檢修通知結果，請重新整理狀態後再試'}),{status:409,headers});}
 }
 const action=path==='/settings/operations'?'/admin/config':path==='/settings/operations/test-email'?'/admin/test-email':path==='/settings/operations/check'?'/admin/check':'/admin/retry-notifications';
 const allowed=action==='/admin/config'?['GET','PUT']:['POST'];
 if(!allowed.includes(request.method))return new Response(JSON.stringify({message:'不支援此方法'}),{status:405,headers});
 const body=request.method==='GET'?undefined:await request.text();
 if(body&&new TextEncoder().encode(body).length>16384)return new Response(JSON.stringify({message:'內容過長'}),{status:413,headers});
 const result=await boundedOperation(signal=>env.OPERATIONS_SERVICE.fetch(new Request('https://operations.internal'+action,{method:request.method,headers:{Authorization:'Bearer '+env.OPERATIONS_BRIDGE_TOKEN,'Content-Type':'application/json'},body,signal})));
 if(action==='/admin/config'&&result.ok){
  const value=await result.json();try{const status=await boundedOperation(signal=>fetchUpstream(UPSTREAM+'/school/maintenance-notices',{headers:authHeaders,redirect:'manual',signal}));value.maintenanceNotice=status.ok?{available:true,...await status.json()}:{available:false};}catch{value.maintenanceNotice={available:false};}return new Response(JSON.stringify(value),{status:200,headers});
 }
 return new Response(result.body,{status:result.status,headers});
}
