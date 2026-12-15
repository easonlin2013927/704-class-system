let busy=false,http=0,background=0;
export const recoveryBusy=()=>busy;
export function trackRequest(res){http++;let released=false;const release=()=>{if(!released){released=true;http--;}};res.once('finish',release);res.once('close',release);}
export async function runBackground(action){if(busy)return; background++;try{return await action();}finally{background--;}}
export async function exclusiveRecovery(action,{timeout=30000}={}){
 if(busy)throw Object.assign(Error('已有備份或還原工作執行中'),{status:409});busy=true;
 try{const end=Date.now()+timeout;while(http||background){if(Date.now()>end)throw Object.assign(Error('仍有操作執行中，請稍後再試'),{status:409});await new Promise(resolve=>setTimeout(resolve,50));}return await action();}
 finally{busy=false;}
}
