const shells=new WeakMap();
export function mountDeferredShell(app){
 const main=app.querySelector(':scope > main');
 if(!main||!app.querySelector(':scope > .topbar'))return false;
 main.dataset.videoEntrance='stable';
 main.innerHTML='<section class="editor-card view-loading" role="status"><p>正在載入此功能…</p><p data-view-load-error hidden></p></section>';
 return true;
}
// Retain connected chrome during feature navigation so its backdrop layers do
// not get torn down. Keys include account/permissions; never reuse across users.
export function mountSchoolShell(app,{chrome,key,view}){
 const previous=shells.get(app),header=app.querySelector(':scope > .topbar'),nav=app.querySelector(':scope > .school-nav'),main=app.querySelector(':scope > main');
 const reused=Boolean(previous&&previous.key===key&&previous.header===header&&previous.nav===nav&&previous.main===main&&header&&nav&&main);
 const markup='<main id="main-content" class="page-shell school-shell" tabindex="-1" data-video-entrance="stable"><div id="school-page"></div></main>';
 if(reused){const template=app.ownerDocument.createElement('template');template.innerHTML=markup;main.replaceWith(template.content.firstElementChild);}
 else app.innerHTML=chrome+markup;
 const nextNav=app.querySelector(':scope > .school-nav');
 for(const button of nextNav?.querySelectorAll('[data-school-view]')||[])button.setAttribute('aria-current',button.dataset.schoolView===view?'page':'false');
 const active=nextNav?.querySelector('[aria-current="page"]');active?.closest('.nav-more')?.setAttribute('open','');
 shells.set(app,{key,header:app.querySelector(':scope > .topbar'),nav:nextNav,main:app.querySelector(':scope > main')});
 return reused;
}
