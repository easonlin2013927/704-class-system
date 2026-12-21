/* Optical chrome only: no accounts, requests, storage, or synthetic form changes. */
const surfaces='.topbar,.school-nav,.settings-tabs,.format-toolbar,.create-options,.nav-more-panel,.form-dialog,.school-dialog,.sidebar-tooltip,.editor-card,.announcement-card,.homework-card,.record-card,.studio-document,.studio-panel,.table-scroll,.profile-preview,.theme-card,.login-card,.auth-card,.today-metric,.feedback-dialog,.glass-mode-panel,.segmented-control,.video-action-panel,.feedback-banner,.system-warning-notice,.summary-tile,.empty-state,.bulk-toolbar,.batch-toolbar';
export function createLiquidGlass(doc){
 const win=doc.defaultView,owned=new Set(),additions=new Set(),ranges=new Set(),navs=new Set();
 let disposed=false,scanFrame=0,pointerFrame=0,pointer=null;
 const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 const infrastructure=doc.createElement('div');infrastructure.dataset.glassInfrastructure='';
 infrastructure.innerHTML='<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:fixed;pointer-events:none"><defs><filter id="liquid-refraction" x="-12%" y="-12%" width="124%" height="124%"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="3" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg><div class="ambient-wallpaper" aria-hidden="true"><i></i><i></i><i></i></div>';
 doc.body.prepend(infrastructure);
 const mark=(el,name)=>{if(!el.classList.contains(name)){el.classList.add(name);owned.add([el,name]);}};
 function align(nav){
  const indicator=nav.querySelector(':scope > .nav-indicator'),active=nav.querySelector('button[aria-current="page"],button[aria-selected="true"],button[aria-pressed="true"]');
  if(!indicator)return;
  const hidden=!active||active.getClientRects().length===0;
  if(indicator.hidden!==hidden)indicator.hidden=hidden;
  if(active){indicator.style.width=`${active.offsetWidth}px`;indicator.style.height=`${active.offsetHeight}px`;indicator.style.transform=`translate(${active.offsetLeft}px,${active.offsetTop}px)`;}
 }
 function updateRange(el){const min=Number(el.getAttribute('min')||0),max=Number(el.getAttribute('max')||100);el.style.setProperty('--range-progress',`${max>min?Math.max(0,Math.min(100,(Number(el.value)-min)/(max-min)*100)):0}%`);}
 function sync(){
  if(disposed)return;
  // Prune replaced views so long sessions do not retain detached forms/cards.
  for(const entry of owned)if(!entry[0].isConnected)owned.delete(entry);
  for(const set of [additions,ranges,navs])for(const el of set)if(!el.isConnected){set.delete(el);resizeObserver?.unobserve(el);}
  for(const el of doc.querySelectorAll(surfaces)){
   if(!win.getComputedStyle||win.getComputedStyle(el).position==='static')mark(el,'liquid-anchor');
   mark(el,'liquid-glass');
   if(!el.querySelector(':scope > .liquid-refraction-edge')){const edge=doc.createElement('span');edge.className='liquid-refraction-edge';edge.setAttribute('aria-hidden','true');el.append(edge);additions.add(edge);}
  }
  for(const el of doc.querySelectorAll('button,input[type="submit"],summary'))mark(el,'liquid-btn');
  for(const el of doc.querySelectorAll('.primary-button'))mark(el,'liquid-btn-accent');
  for(const el of doc.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]),select,textarea,.rich-editor'))mark(el,'liquid-input');
  for(const el of doc.querySelectorAll('.switch-row input[type="checkbox"]'))mark(el,'liquid-toggle');
  for(const el of doc.querySelectorAll('input[type="range"]')){mark(el,'liquid-slider');ranges.add(el);updateRange(el);}
  for(const nav of doc.querySelectorAll('.settings-tabs,.segmented-control,.floating-nav')){
   mark(nav,'floating-nav');if(!navs.has(nav)){navs.add(nav);resizeObserver?.observe(nav);}
   if(!nav.querySelector(':scope > .nav-indicator')){const el=doc.createElement('span');el.className='nav-indicator';el.setAttribute('aria-hidden','true');nav.append(el);additions.add(el);}
   align(nav);
  }
 }
 function schedule(){if(!scanFrame&&!disposed)scanFrame=win.requestAnimationFrame(()=>{scanFrame=0;sync();});}
 function track(event){
  if(reduced?.matches||event.pointerType==='touch')return;
  const el=event.target.closest?.('.liquid-glass');if(!el)return;
  pointer={el,x:event.clientX,y:event.clientY};
  if(!pointerFrame)pointerFrame=win.requestAnimationFrame(()=>{
   pointerFrame=0;const p=pointer;pointer=null;if(!p?.el.isConnected)return;
   const box=p.el.getBoundingClientRect();p.el.style.setProperty('--x',`${p.x-box.left}px`);p.el.style.setProperty('--y',`${p.y-box.top}px`);
  });
 }
 const input=event=>{if(event.target.matches?.('.liquid-slider'))updateRange(event.target);};
 const observer=new win.MutationObserver(schedule);
 observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-selected','aria-pressed','hidden']});
 const resizeObserver=win.ResizeObserver?new win.ResizeObserver(()=>{for(const nav of navs)align(nav);}):null;
 doc.addEventListener('pointermove',track,{passive:true});doc.addEventListener('input',input);doc.addEventListener('click',schedule);
 win.addEventListener('resize',schedule,{passive:true});
 sync();for(const nav of navs)resizeObserver?.observe(nav);
 doc.fonts?.ready.then(()=>{if(!disposed)schedule();});
 return {sync,dispose(){
  disposed=true;observer.disconnect();resizeObserver?.disconnect();win.cancelAnimationFrame(scanFrame);win.cancelAnimationFrame(pointerFrame);
  doc.removeEventListener('pointermove',track);doc.removeEventListener('input',input);doc.removeEventListener('click',schedule);win.removeEventListener('resize',schedule);
  for(const [el,name] of owned){el.classList.remove(name);el.style.removeProperty('--x');el.style.removeProperty('--y');}
  for(const el of ranges)el.style.removeProperty('--range-progress');
  for(const el of additions)el.remove();infrastructure.remove();owned.clear();additions.clear();ranges.clear();navs.clear();
 }};
}
