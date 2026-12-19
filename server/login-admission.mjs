const busy=()=>Object.assign(new Error('目前登入人數較多，請稍候再試。'),{status:503,code:'LOGIN_BUSY',retryAfter:3});
import {loginCancelled as cancelled} from './login-session.mjs';
export function createLoginAdmission({maxActive=16,maxQueued=48,maxWaitMs=10000}={}){
 if(!Number.isInteger(maxActive)||maxActive<1||!Number.isInteger(maxQueued)||maxQueued<0||!Number.isFinite(maxWaitMs)||maxWaitMs<1)throw Error('Invalid admission limits');
 let active=0,rejected=0;const queue=[];
 const drain=()=>{while(active<maxActive&&queue.length)start(queue.shift());};
 function start(job){
  clearTimeout(job.timer);job.signal?.removeEventListener('abort',job.abort);
  if(job.signal?.aborted){job.reject(cancelled(job.signal));drain();return;}
  active++;
  Promise.resolve().then(()=>job.action()).then(value=>{active--;job.resolve(value);drain();},error=>{active--;job.reject(error);drain();});
 }
 return {
  stats:()=>({active,queued:queue.length,rejected,maxActive,maxQueued,maxWaitMs}),
  run(action,{signal}={}){
   if(signal?.aborted)return Promise.reject(cancelled(signal));
   return new Promise((resolve,reject)=>{
    const job={action,resolve,reject,signal};
    if(active<maxActive){start(job);return;}
    if(queue.length>=maxQueued){rejected++;reject(busy());return;}
    const remove=error=>{const index=queue.indexOf(job);if(index<0)return;queue.splice(index,1);clearTimeout(job.timer);signal?.removeEventListener('abort',job.abort);reject(error);};
    job.abort=()=>remove(cancelled(signal));signal?.addEventListener('abort',job.abort,{once:true});
    job.timer=setTimeout(()=>{rejected++;remove(busy());},maxWaitMs);queue.push(job);
   });
  },
 };
}
