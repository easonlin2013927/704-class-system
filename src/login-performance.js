const stages=new Set(['config','banner','captcha-sdk','captcha-challenge','firebase-sdk','provider-popup','backend','features','home']);
const values={};
export async function withLoginSpan(stage,action){
 const start=performance.now();let failed=false;
 try{return await action();}catch(error){failed=true;throw error;}
 finally{if(stages.has(stage)){const row=values[stage]??={count:0,failures:0,totalMs:0,lastMs:0};row.count++;row.failures+=Number(failed);row.lastMs=Math.round(performance.now()-start);row.totalMs+=row.lastMs;}}
}
export function loginPerformanceSnapshot(){return structuredClone(values);}
