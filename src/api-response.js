import {codeForStatus,systemError,reportSystemError,systemErrors} from './system-errors.js';
export async function systemFetch(url,options={}, {fetchImpl=fetch,timeoutMs=20000,report=true,consume=response=>response}={}){
 const controller=new AbortController();
 const abort=()=>controller.abort(options.signal?.reason);
 if(options.signal?.aborted)abort();else options.signal?.addEventListener('abort',abort,{once:true});
 let phase='headers';
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl(url,{...options,signal:controller.signal});
  phase='body';
  if(response.ok&&response.headers.get('Content-Type')?.includes('text/html'))throw systemError('SYS-HOST-007');
  if(!response.ok)await readApiJson(response.clone(),{report:false});
  const result=await consume(response);
  if(response.ok&&typeof window!=='undefined')window.dispatchEvent(new Event('system-reachable'));
  return result;
 }catch(error){
  if(options.signal?.aborted){
   if(options.signal.reason?.supportCode)throw report?reportSystemError(options.signal.reason):options.signal.reason;
   throw error;
  }
  const failure=controller.signal.aborted?systemError(phase==='headers'?'SYS-NET-005':'SYS-NET-006'):error.supportCode?error:systemError(globalThis.navigator?.onLine===false?'SYS-NET-001':'SYS-NET-002');
  throw report?reportSystemError(failure):failure;
 }finally{clearTimeout(timer);options.signal?.removeEventListener('abort',abort);}
}
export function fetchApiResponse(url,options={},settings={}){
 return systemFetch(url,options,{...settings,consume:async response=>({response,data:await readApiJson(response,{report:false})})});
}
export async function readSystemBlob(response){
 try{return await response.blob();}catch{throw reportSystemError(systemError('SYS-NET-007'));}
}
export function systemReader(response){
 const reader=response.body.getReader();
 return {async read(){try{return await reader.read();}catch{throw reportSystemError(systemError('SYS-NET-008'));}},releaseLock:()=>reader.releaseLock()};
}
export async function readApiJson(response,{report=true}={}){
 let data;
 try{data=await response.json();}
 catch(cause){
  if(cause.name==='AbortError')throw cause;
  const error=systemError(response.status>=500?codeForStatus(response.status):response.ok?'SYS-API-002':'SYS-HOST-004',{status:response.status,requestId:response.headers.get('X-704-Request-ID')||''});
  throw report?reportSystemError(error):error;
 }
 if((response.status>=500||!response.ok&&Object.hasOwn(systemErrors,data?.supportCode))&&!['SYSTEM_MAINTENANCE','LOGIN_BUSY'].includes(data?.code)){
  const code=Object.hasOwn(systemErrors,data?.supportCode)?data.supportCode:codeForStatus(response.status);
  const error=systemError(code,{status:response.status,requestId:typeof data?.requestId==='string'?data.requestId:response.headers.get('X-704-Request-ID')||''});
  throw report?reportSystemError(error):error;
 }
 if(response.ok&&(data===null||typeof data!=='object')){
  const error=systemError('SYS-API-004',{status:response.status});
  throw report?reportSystemError(error):error;
 }
 return data||{};
}
