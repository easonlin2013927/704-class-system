async page=>{
 const checks=[];const check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 await page.route('**/__xr-metrics',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
 await page.goto('http://127.0.0.1:4173/__xr-metrics');
 await page.emulateMedia({reducedMotion:'no-preference'});
 const result=await page.evaluate(async()=>{
  document.body.innerHTML='<main id="fixture" data-video-scope="student:a:today"><strong data-video-metric="count" aria-label="作業數">3</strong></main>';
  const {initVideoInteractions}=await import('/src/video-interactions.js');
  initVideoInteractions(document)();
  const root=document.querySelector('#fixture'),calls=[];
  const original=Element.prototype.animate;
  Element.prototype.animate=function(frames,options){const animation=original.call(this,frames,options);if(this.hasAttribute('data-video-metric'))calls.push({element:this,animation,frames,options});return animation;};
  const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
  const stop=initVideoInteractions(root);await settle();
  const results=[];const test=(value,label)=>results.push({value,label});
  test(calls.length===0,'Initial real value does not animate');
  let metric=root.querySelector('strong');metric.firstChild.data='4';await settle();
  test(calls.length===1,'Text node value change animates');
  test(metric.textContent==='4'&&metric.getAttribute('aria-label')==='作業數','Real text and ARIA remain final');
  test(calls[0]?.options.duration===180&&calls[0]?.frames.some(frame=>frame.translate)&&calls[0]?.frames.some(frame=>frame.opacity<1),'Metric uses short slide and fade');
  metric.textContent='4';await settle();test(calls.length===1,'Same value polling does not replay');
  root.innerHTML='<strong data-video-metric="count" aria-label="作業數">4</strong>';await settle();
  test(calls.length===1,'Same value DOM replacement does not replay');
  metric=root.querySelector('strong');metric.textContent='5';await settle();
  test(calls.length===2,'Changed value DOM replacement animates');
  const previous=calls.at(-1)?.animation;metric.textContent='6';await settle();
  test(calls.length===3&&previous.playState==='idle','Rapid value update cancels old animation');
  root.dataset.videoScope='student:b:today';metric.textContent='90';await settle();
  test(calls.length===3,'Account switch establishes new baseline');
  root.dataset.videoScope='student:a:today';metric.textContent='12';await settle();
  test(calls.length===3,'Returning account does not reuse stale baseline');
  root.dataset.videoScope='student:a:grades';metric.textContent='80';await settle();
  test(calls.length===3,'View switch establishes new baseline');
  metric.textContent='81';await settle();test(calls.length===4,'New scope subsequent change animates');
  window.xrMetrics={root,calls,stop,settle,initVideoInteractions,original};
  return results;
 });
 for(const item of result)check(item.value,item.label);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>xrMetrics.root.querySelector('strong').getAnimations().length===0);
 const reduced=await page.evaluate(async()=>{
  const {root,calls,settle}=xrMetrics,metric=root.querySelector('strong');
  const count=calls.length;await settle();const stopped=metric.getAnimations().length===0;
  metric.textContent='82';await settle();return {stopped,skipped:calls.length===count};
 });
 check(reduced.stopped,'Enabling reduced motion stops running animation');check(reduced.skipped,'Reduced motion skips changed value animation');
 await page.emulateMedia({reducedMotion:'no-preference'});
 const cleanup=await page.evaluate(async()=>{
  const {root,calls,settle,stop,initVideoInteractions,original}=xrMetrics;
  root.querySelector('strong').textContent='83';await settle();const running=calls.at(-1).animation;
  stop();const cancelled=running.playState==='idle';const count=calls.length;
  root.querySelector('strong').textContent='84';await settle();const disconnected=calls.length===count;
  const stopAgain=initVideoInteractions(root);await settle();const fresh=calls.length===count;
  stopAgain();Element.prototype.animate=original;delete window.xrMetrics;
  return {cancelled,disconnected,fresh};
 });
 check(cleanup.cancelled,'Cleanup cancels active metric animation');check(cleanup.disconnected,'Cleanup disconnects metric observer');check(cleanup.fresh,'Reinitialization starts with empty metric cache');
 return {passed:checks.length,checks};
}
