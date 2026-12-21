// Metadata only; business data stays in the existing active-view state.
export function createViewResource(){
 let current;
 return {
  ready:key=>current?.key===key&&current.ready===true,
  clear(){current=null;},
  load(key,action){
   if(current?.key===key)return current.promise;
   const entry={key,ready:false};current=entry;
   entry.promise=Promise.resolve().then(action).then(value=>{if(current===entry)entry.ready=true;return value;}).catch(error=>{if(current===entry)current=null;throw error;});
   return entry.promise;
  },
 };
}
