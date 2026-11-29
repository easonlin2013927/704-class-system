let currentAccount=null,collapsed=false,cleanup=null;

export function syncSidebarNavigation(app,accountId){
 cleanup?.();cleanup=null;
 const account=accountId==null?null:String(accountId);
 if(account!==currentAccount){currentAccount=account;collapsed=false;}
 const nav=app.querySelector('.school-nav'),toggle=nav?.querySelector('[data-sidebar-toggle]');
 if(!account||!toggle){delete app.dataset.sidebarCollapsed;return;}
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
 toggle.onclick=()=>{collapsed=!collapsed;sync();hide();};
 nav.addEventListener('pointerover',show);nav.addEventListener('focusin',show);
 nav.addEventListener('pointerout',hide);nav.addEventListener('focusout',hide);
 nav.addEventListener('scroll',hide);nav.addEventListener('keydown',onKey);window.addEventListener('resize',hide);
 cleanup=()=>{
  toggle.onclick=null;tooltip.remove();
  nav.removeEventListener('pointerover',show);nav.removeEventListener('focusin',show);
  nav.removeEventListener('pointerout',hide);nav.removeEventListener('focusout',hide);
  nav.removeEventListener('scroll',hide);nav.removeEventListener('keydown',onKey);window.removeEventListener('resize',hide);
 };
 sync();
}
