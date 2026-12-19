import {monitorEventLoopDelay} from 'node:perf_hooks';
import {cpus} from 'node:os';
const allowed=new Set(['password','provider','captcha','password-work','schedule']);
export function createLoginObservability(){
 const rows={};const loop=monitorEventLoopDelay({resolution:20});loop.enable();
 return {
  async span(stage,action){const at=performance.now();let failed=false;try{return await action();}catch(error){failed=true;throw error;}finally{if(allowed.has(stage)){const row=rows[stage]??={count:0,failures:0,totalMs:0,maxMs:0};const ms=Math.round(performance.now()-at);row.count++;row.failures+=Number(failed);row.totalMs+=ms;row.maxMs=Math.max(row.maxMs,ms);}}},
  snapshot(db,admission,password){return {stages:structuredClone(rows),rssBytes:process.memoryUsage().rss,cpu:process.cpuUsage(),cpuCount:cpus().length,eventLoopMaxMs:Number.isFinite(loop.max)?Math.round(loop.max/1e6):0,pool:{total:db.totalCount||0,idle:db.idleCount||0,waiting:db.waitingCount||0},admission:admission.stats(),password:password.stats()};},
  close(){loop.disable();},
 };
}
