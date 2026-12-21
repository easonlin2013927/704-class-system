import {openDialog,closeDialog} from './dialog-motion.js';
// Video-inspired interactions preserve the existing controls and permission checks.
const instances=new WeakMap(),results=new WeakMap(),entrances=new WeakMap(),shellEntrances=new WeakMap();
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let serial=0;

export function setVideoResult(button,success){
 if(!button?.isConnected)return;
 const previous=results.get(button);if(previous)clearTimeout(previous.timer);
 const label=previous?previous.label:button.getAttribute('aria-label');
 button.dataset.videoResult=success?'success':'error';
 button.setAttribute('aria-label',`${success?'完成':'失敗'}：${label||button.textContent.trim()}`);
 const timer=setTimeout(()=>{
  button.removeAttribute('data-video-result');
  if(label===null)button.removeAttribute('aria-label');else button.setAttribute('aria-label',label);
  results.delete(button);
 },1400);
 results.set(button,{timer,label});
}

export async function copyVideoText(button,text){
 try{await navigator.clipboard.writeText(text);setVideoResult(button,true);return true;}
 catch{setVideoResult(button,false);return false;}
}

export function renderProgressSteps(labels,current){
 return `<ol class="video-steps" aria-label="操作進度">${labels.map((label,i)=>`<li class="${i<current?'complete':i===current?'current':''}" ${i===current?'aria-current="step"':''}><span aria-hidden="true">${i<current?'✓':i+1}</span><strong>${escape(label)}</strong></li>`).join('')}</ol>`;
}

export function renderFlowDiagram({title,nodes}){
 return `<figure class="video-flow"><figcaption>${escape(title)}</figcaption><ol>${nodes.map(node=>`<li><strong>${escape(typeof node==='string'?node:node.title)}</strong>${typeof node==='object'&&node.detail?`<small>${escape(node.detail)}</small>`:''}</li>`).join('')}</ol></figure>`;
}

export async function videoEntrance(element,{initial=false,key=''}={}){
 if(!element?.isConnected||!element.animate)return;
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 const previous=entrances.get(element);
 const shell=element.closest('#app')||element;
 if(media.matches){shellEntrances.get(shell)?.cancel();entrances.set(element,{key});return;}
 if(previous?.key===key)return;
 shellEntrances.get(shell)?.cancel();
 // Routine navigation must not fade the entire content to 25% or trigger the
 // nested card entrance observer. Initial sign-in keeps its separate reveal.
 if(!initial){element.dataset.videoEntrance='stable';entrances.set(element,{key});return;}
 const doc=element.ownerDocument;let curtain;
 const animations=[],state={key,cancel:()=>{
  media.removeEventListener('change',finish);
  doc.removeEventListener('click',interrupt,true);doc.removeEventListener('focusin',interrupt,true);curtain?.remove();
  animations.forEach(animation=>animation.cancel());
  if(entrances.get(element)===state)element.removeAttribute('data-video-entrance');
  if(shellEntrances.get(shell)===state)shellEntrances.delete(shell);
 }};
 const interrupt=event=>{if(event.type==='click'||shell.contains(event.target))state.cancel();};
 entrances.set(element,state);shellEntrances.set(shell,state);
 const animate=(node,frames,options)=>{
  const animation=node.animate(frames,{easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards',...options});
  animations.push(animation);return animation.finished.catch(()=>{});
 };
 const finish=()=>{if(media.matches)animations.forEach(animation=>{try{animation.finish();}catch{animation.cancel();}});};
 media.addEventListener('change',finish);
 element.dataset.videoEntrance=initial?'reveal':'page';
 try{
  let reveal=Promise.resolve();
  if(initial){
   curtain=doc.createElement('div');curtain.className='video-entry-curtain';curtain.setAttribute('aria-hidden','true');doc.body.append(curtain);
   doc.addEventListener('click',interrupt,true);doc.addEventListener('focusin',interrupt,true);
   reveal=animate(curtain,[{clipPath:'polygon(0 0,100% 0,100% 100%,0 100%,0 0)'},{clipPath:'polygon(100% 0,100% 0,100% 100%,0 100%,0 100%)',offset:.5},{clipPath:'polygon(100% 100%,100% 100%,100% 100%,100% 100%,100% 100%)'}],{duration:650,easing:doc.documentElement.dataset.style==='liquid-glass'?'cubic-bezier(.32,.72,0,1)':'linear'});
   const topbar=shell.querySelector('.topbar'),sidebar=shell.querySelector('.school-nav');
   if(topbar)animate(topbar,[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:220});
   if(sidebar)animate(sidebar,[{opacity:0,transform:'translateX(-18px)'},{opacity:1,transform:'none'}],{duration:360,delay:30});
  }
  const page=animate(element,initial?[{opacity:.6,transform:'translateY(8px)'},{opacity:1,transform:'none'}]:[{opacity:.25},{opacity:1}],{duration:initial?430:220,delay:initial?70:0});
  await Promise.all([page,reveal]);
 }finally{
  state.cancel();
 }
}

export function initVideoInteractions(root=document,{onSearch}={}){
 if(instances.has(root))return instances.get(root);
 const doc=root.ownerDocument||root,win=doc.defaultView;
 const menus=new Set(),searchButtons=new Set(),processed=new WeakSet();let opened=null,searchDialog=null,searchReturn=null;
 const metricValues=new Map(),metricAnimations=new Map(),metricMedia=win.matchMedia('(prefers-reduced-motion: reduce)');let metricScopes='';
 const stopMetrics=()=>{for(const animation of metricAnimations.values())animation.cancel();metricAnimations.clear();};
 const scanMetrics=()=>{
  const scopes=[...(root.matches?.('[data-video-scope]')?[root]:[]),...root.querySelectorAll('[data-video-scope]')];
  const nextScopes=JSON.stringify(scopes.map(node=>node.dataset.videoScope));
  if(nextScopes!==metricScopes){metricScopes=nextScopes;metricValues.clear();stopMetrics();}
  for(const [node,animation] of metricAnimations)if(!node.isConnected){animation.cancel();metricAnimations.delete(node);}
  for(const node of root.querySelectorAll('[data-video-metric]')){
   const text=node.textContent.trim(),key=JSON.stringify([node.closest('[data-video-scope]')?.dataset.videoScope||'',node.dataset.videoMetric]);
   const value=/^[+-]?(?:\d[\d,]*(?:\.\d+)?|\.\d+)%?$/.test(text)?Number(text.replace(/[,％%]/g,'')):null;
   const previous=metricValues.get(key);metricValues.delete(key);metricValues.set(key,value);
   if(metricValues.size>256)metricValues.delete(metricValues.keys().next().value);
   if(previous===value)continue;
   metricAnimations.get(node)?.cancel();metricAnimations.delete(node);
   if(previous==null||value==null||metricMedia.matches||!node.animate)continue;
   const animation=node.animate([{opacity:.35,translate:`0 ${value>previous?'8px':'-8px'}`},{opacity:1,translate:'0 0'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'});
   metricAnimations.set(node,animation);
   animation.finished.catch(()=>{}).finally(()=>{if(metricAnimations.get(node)===animation)metricAnimations.delete(node);});
  }
 };
 const metricPreference=()=>{if(metricMedia.matches)stopMetrics();};
 metricMedia.addEventListener('change',metricPreference);
 const visible=node=>node.isConnected&&!node.closest('[hidden]')&&node.getClientRects().length>0;
 const controls=panel=>[...panel.querySelectorAll('button,a[href]')].filter(node=>!node.disabled&&visible(node));
 const position=entry=>{
  const rect=entry.trigger.getBoundingClientRect(),panel=entry.panel;
  const width=Math.min(264,win.innerWidth-24);panel.style.width=`${width}px`;
  panel.style.maxHeight=`${Math.max(100,win.innerHeight-24)}px`;
  const height=panel.getBoundingClientRect().height;
  panel.style.left=`${Math.max(12,Math.min(rect.right-width,win.innerWidth-width-12))}px`;
  panel.style.top=`${Math.max(12,Math.min(rect.bottom+8,win.innerHeight-height-12))}px`;
 };
 const close=(restore=false)=>{
  if(!opened)return;const entry=opened;opened=null;
  if(entry.panel.hidePopover&&entry.panel.matches(':popover-open'))entry.panel.hidePopover();
  entry.panel.hidden=true;entry.trigger.setAttribute('aria-expanded','false');
  if(restore&&entry.trigger.isConnected)entry.trigger.focus();
 };
 const toggle=entry=>{
  if(opened===entry){close(true);return;}
  close();opened=entry;entry.panel.hidden=false;if(entry.panel.showPopover)entry.panel.showPopover();entry.trigger.setAttribute('aria-expanded','true');position(entry);
  controls(entry.panel)[0]?.focus();
 };
 const scan=()=>{
  scanMetrics();
  for(const button of searchButtons)if(!button.isConnected)searchButtons.delete(button);
  for(const entry of menus)if(!entry.trigger.isConnected){if(opened===entry)close();menus.delete(entry);}
  for(const host of root.querySelectorAll('[data-video-menu],.announcement-card .card-actions,.homework-row .school-actions')){
   if(processed.has(host)||!host.querySelector('button'))continue;
   processed.add(host);
   const panel=doc.createElement('div'),trigger=doc.createElement('button');
   panel.id=`video-actions-${++serial}`;panel.className='video-action-panel';panel.hidden=true;if(panel.showPopover)panel.popover='manual';
   panel.setAttribute('role','group');panel.setAttribute('aria-label','管理操作');
   while(host.firstChild)panel.append(host.firstChild);
   trigger.type='button';trigger.className='video-menu-trigger';trigger.textContent='⋮';
   trigger.setAttribute('aria-label','管理選單');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',panel.id);
   host.append(trigger,panel);const entry={host,trigger,panel};menus.add(entry);
   trigger.addEventListener('click',event=>{event.stopPropagation();toggle(entry);});
  }
  if(typeof onSearch==='function')for(const nav of root.querySelectorAll('.top-actions')){
   if(nav.querySelector('[data-video-search]'))continue;
   const button=doc.createElement('button');button.type='button';button.className='secondary-button video-search-trigger';button.dataset.videoSearch='';
   button.setAttribute('aria-label','全站搜尋');button.innerHTML='<svg class="video-search-symbol" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><span class="video-search-label">搜尋</span><kbd>Ctrl / ⌘ K</kbd>';button.addEventListener('click',openSearch);searchButtons.add(button);nav.prepend(button);
  }
 };
 const openSearch=()=>{
  if(typeof onSearch!=='function'||!root.querySelector('.top-actions'))return;
  if(searchDialog?.open)return;
  searchReturn=doc.activeElement;close();searchDialog=doc.createElement('dialog');searchDialog.className='form-dialog video-command';
  searchDialog.innerHTML='<form><header><label for="video-command-query">全站搜尋</label><button type="button" data-command-close aria-label="關閉搜尋">×</button></header><input id="video-command-query" name="q" type="search" minlength="2" maxlength="100" placeholder="搜尋有權查看的班級資料" required><p>輸入至少兩個字。搜尋結果依帳號權限顯示。</p><button type="submit" class="primary-button">搜尋</button></form>';
  doc.body.append(searchDialog);
  searchDialog.addEventListener('close',()=>{searchDialog?.remove();searchDialog=null;if(searchReturn?.isConnected)searchReturn.focus();});
  searchDialog.querySelector('[data-command-close]').onclick=()=>closeDialog(searchDialog);
  searchDialog.addEventListener('click',event=>{if(event.target===searchDialog){const rect=searchDialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeDialog(searchDialog);}});
  searchDialog.querySelector('form').onsubmit=event=>{event.preventDefault();const query=searchDialog.querySelector('input').value.trim();if(query.length<2)return;closeDialog(searchDialog).then(()=>onSearch(query));};
  openDialog(searchDialog);searchDialog.querySelector('input').focus();
 };
 const click=event=>{
  if(opened&&!opened.panel.contains(event.target)&&event.target!==opened.trigger)close();
  else if(opened&&event.target.closest('button,a[href]')&&opened.panel.contains(event.target))queueMicrotask(()=>close());
  const copy=event.target.closest('[data-video-copy]');
  if(copy&&!copy.disabled){copy.disabled=true;copyVideoText(copy,copy.dataset.videoCopy).finally(()=>{copy.disabled=false;});}
 };
 const keydown=event=>{
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==='k'&&typeof onSearch==='function'&&root.querySelector('.top-actions')){event.preventDefault();openSearch();return;}
  if(event.key==='Escape'){
   if(opened){event.preventDefault();event.stopPropagation();close(true);}
   const options=root.querySelector('#create-options:not([hidden])');if(options){options.hidden=true;root.querySelector('#create-toggle')?.setAttribute('aria-expanded','false');root.querySelector('#create-toggle')?.focus();}
   return;
  }
  if(!opened)return;
  if(event.key==='Tab'){close(true);return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  const buttons=controls(opened.panel),index=buttons.indexOf(doc.activeElement);if(!buttons.length)return;
  event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
 };
 const reposition=()=>{if(opened)position(opened);};
 const focusin=event=>{if(opened&&!opened.panel.contains(event.target)&&opened.trigger!==event.target)close();};
 const observer=new MutationObserver(scan);scan();observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-video-scope','data-video-metric']});
 root.addEventListener('click',click);root.addEventListener('keydown',keydown,true);root.addEventListener('focusin',focusin);
 win.addEventListener('resize',reposition);win.addEventListener('scroll',reposition,true);
 const cleanup=()=>{observer.disconnect();stopMetrics();metricValues.clear();metricMedia.removeEventListener('change',metricPreference);close();searchDialog?.close();for(const button of searchButtons){button.removeEventListener('click',openSearch);button.remove();}searchButtons.clear();for(const {host,trigger,panel} of menus){while(panel.firstChild)host.insertBefore(panel.firstChild,trigger);trigger.remove();panel.remove();}menus.clear();root.removeEventListener('click',click);root.removeEventListener('keydown',keydown,true);root.removeEventListener('focusin',focusin);win.removeEventListener('resize',reposition);win.removeEventListener('scroll',reposition,true);instances.delete(root);};
 instances.set(root,cleanup);return cleanup;
}
