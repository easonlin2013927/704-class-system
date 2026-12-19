export function createRequestScheduler(){
 let generation=0;const pending=new Map();
 return {
  invalidate(){generation++;pending.clear();},
  read(identity,path,action){
   const key=JSON.stringify([generation,identity,path]);
   if(!pending.has(key)){
    const promise=Promise.resolve().then(action).finally(()=>{if(pending.get(key)===promise)pending.delete(key);});
    pending.set(key,promise);
   }
   return pending.get(key);
  },
 };
}
