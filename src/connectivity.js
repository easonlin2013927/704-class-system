import {systemError,reportSystemError} from './system-errors.js';

// Online/offline events are hints, not proof that the application is unavailable.
export async function probeWebsite({fetchImpl=fetch,baseURI=document.baseURI,signal,timeoutMs=10000}={}){
 const controller=new AbortController();
 const abort=()=>controller.abort(signal?.reason);
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const url=new URL('./index.html',baseURI);url.searchParams.set('connectivity',String(Date.now()));
  const response=await fetchImpl(url,{method:'HEAD',cache:'no-store',credentials:'omit',signal:controller.signal});
  // Any readable HTTP response proves network reachability, even a missing file.
  if(!response.status||response.type==='opaque')throw Error('No readable response');
 }catch(error){
  if(signal?.aborted)throw error;
  throw systemError(controller.signal.aborted?'SYS-NET-012':'SYS-NET-011');
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}

export function initConnectivityGuard(_version='',{probe=probeWebsite,initialDelayMs=3000,intervalMs=60000}={}){
 let active=null,timer=null,disposed=false;
 const schedule=()=>{clearTimeout(timer);if(!disposed&&document.visibilityState!=='hidden')timer=setTimeout(verify,initialDelayMs);};
 const verify=async()=>{
  if(disposed||active||document.visibilityState==='hidden')return;
  const controller=new AbortController();active=controller;
  try{await probe({signal:controller.signal});}
  catch(error){if(!disposed&&!controller.signal.aborted&&document.visibilityState!=='hidden')reportSystemError(error.supportCode?error:systemError('SYS-NET-011'));}
  finally{if(active===controller)active=null;}
 };
 const visibility=()=>{
  if(document.visibilityState==='hidden'){clearTimeout(timer);active?.abort();active=null;}
  else schedule();
 };
 window.addEventListener('offline',schedule);window.addEventListener('online',schedule);
 document.addEventListener('visibilitychange',visibility);
 schedule();const interval=setInterval(verify,intervalMs);
 return ()=>{disposed=true;clearTimeout(timer);clearInterval(interval);active?.abort();window.removeEventListener('offline',schedule);window.removeEventListener('online',schedule);document.removeEventListener('visibilitychange',visibility);};
}
