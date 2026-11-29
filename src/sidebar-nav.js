let currentAccount=null,collapsed=false,cleanup=null,selection=null;

export function syncSidebarNavigation(app,accountId){
 cleanup?.();cleanup=null;
 const account=accountId==null?null:String(accountId);
 if(account!==currentAccount){currentAccount=account;collapsed=false;selection=null;}
 const nav=app.querySelector('.school-nav'),toggle=nav?.querySelector('[data-sidebar-toggle]');
 if(!account||!toggle){delete app.dataset.sidebarCollapsed;selection=null;return;}
 const previous=selection,active=nav.querySelector('[data-school-view][aria-current="page"]');
 const marker=document.createElement('span');marker.dataset.navigationMarker='';marker.setAttribute('aria-hidden','true');nav.append(marker);
 nav.dataset.navigationMotion='';
 let animation=null,frame=0,trackUntil=0,disposed=false;
 const rectOf=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
 const visible=rect=>rect.width>0&&rect.height>0&&rect.x<innerWidth&&rect.y<innerHeight&&rect.x+rect.width>0&&rect.y+rect.height>0;
 const place=()=>{
  if(disposed||!active||!nav.isConnected)return null;
  const rect=rectOf(active),box=nav.getBoundingClientRect();
  marker.hidden=!visible(rect);
  Object.assign(marker.style,{left:`${rect.x-box.x+nav.scrollLeft-nav.clientLeft}px`,top:`${rect.y-box.y+nav.scrollTop-nav.clientTop}px`,width:`${rect.width}px`,height:`${rect.height}px`});
  selection={key:active.dataset.schoolView,rect,region:active.closest('.nav-secondary')?'secondary':'primary'};
  return rect;
 };
 const realign=()=>{animation?.cancel();animation=null;place();};
 const track=()=>{frame=0;if(disposed)return;place();if(animation)selection.rect=rectOf(marker);if(animation||performance.now()<trackUntil)frame=requestAnimationFrame(track);};
 const follow=()=>{trackUntil=performance.now()+280;if(!frame)frame=requestAnimationFrame(track);};
 const onToggle=()=>{realign();follow();};
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const sync=()=>{
  app.dataset.sidebarCollapsed=String(collapsed);
  toggle.setAttribute('aria-expanded',String(!collapsed));
  toggle.setAttribute('aria-label',collapsed?'展開功能導覽':'收合功能導覽');
  toggle.title=collapsed?'展開功能導覽':'收合功能導覽';
  toggle.dataset.tooltip=toggle.title;
 };
 const tooltip=document.createElement('div');
 tooltip.className='sidebar-tooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;document.body.append(tooltip);
 const hide=()=>{tooltip.hidden=true;};
 const onKey=event=>{if(event.key==='Escape')hide();};
 const show=event=>{
  const control=event.target.closest('[data-sidebar-toggle],[data-school-view],summary');
  if(!control||!nav.contains(control)||!matchMedia('(min-width:921px)').matches)return;
  tooltip.textContent=control.getAttribute('aria-label');tooltip.hidden=false;
  const rect=control.getBoundingClientRect(),box=tooltip.getBoundingClientRect();
  tooltip.style.left=`${Math.min(innerWidth-box.width-8,nav.getBoundingClientRect().right+12)}px`;
  tooltip.style.top=`${Math.max(8,Math.min(innerHeight-box.height-8,rect.top+(rect.height-box.height)/2))}px`;
 };
 toggle.onclick=()=>{collapsed=!collapsed;sync();hide();realign();follow();};
 nav.addEventListener('pointerover',show);nav.addEventListener('focusin',show);
 nav.addEventListener('pointerout',hide);nav.addEventListener('focusout',hide);
 const onLayout=()=>{hide();realign();follow();};
 nav.addEventListener('scroll',onLayout,true);nav.addEventListener('toggle',onToggle,true);
 nav.addEventListener('keydown',onKey);window.addEventListener('resize',onLayout);window.addEventListener('scroll',onLayout,true);
 reduced.addEventListener('change',realign);
 const observer=new ResizeObserver(()=>place());observer.observe(nav);if(active)observer.observe(active);
 cleanup=()=>{
  disposed=true;cancelAnimationFrame(frame);animation?.cancel();observer.disconnect();
  marker.remove();delete nav.dataset.navigationMotion;
  toggle.onclick=null;tooltip.remove();
  nav.removeEventListener('pointerover',show);nav.removeEventListener('focusin',show);
  nav.removeEventListener('pointerout',hide);nav.removeEventListener('focusout',hide);
  nav.removeEventListener('scroll',onLayout,true);nav.removeEventListener('toggle',onToggle,true);
  nav.removeEventListener('keydown',onKey);window.removeEventListener('resize',onLayout);window.removeEventListener('scroll',onLayout,true);
  reduced.removeEventListener('change',realign);
 };
 sync();
 const target=place();
 if(target&&previous&&previous.key!==selection.key&&!reduced.matches&&visible(target)){
  const from=previous.rect,sameRegion=previous.region===selection.region;
  const frames=visible(from)&&sameRegion?[{transform:`translate(${from.x-target.x}px,${from.y-target.y}px) scale(${from.width/target.width},${from.height/target.height})`},{transform:'none'}]:[{opacity:0},{opacity:1}];
  animation=marker.animate(frames,{duration:220,easing:'cubic-bezier(.22,.61,.36,1)'});
  animation.onfinish=()=>{animation=null;place();};
 }
 // Follow the short selection and panel transitions without a permanent frame loop.
 if(animation)follow();
}
