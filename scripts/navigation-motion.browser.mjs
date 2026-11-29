async page=>{
 const checks=[],check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 await page.goto('http://127.0.0.1:4173/');
 await page.setViewportSize({width:1280,height:800});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(async()=>{
  window.school=await import('/src/school.js');window.sidebar=await import('/src/sidebar-nav.js');
  document.body.innerHTML='<div id="app"></div>';
  for(const href of ['/src/sidebar-nav.css','/src/navigation-motion.css']){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);}
  window.drawNavigation=(key='today',account='motion-a')=>{
   document.querySelector('#app').innerHTML='<header class="topbar">704</header>'+school.schoolNav({role:'student',favorites:[]},key)+'<main><button id="content-focus">內容</button></main>';
   sidebar.syncSidebarNavigation(document.querySelector('#app'),account);
   document.querySelectorAll('[data-school-view]').forEach(button=>button.onclick=()=>drawNavigation(button.dataset.schoolView,account));
  };drawNavigation();
 });
 await page.waitForTimeout(100);
 const animations=()=>page.evaluate(()=>document.querySelector('[data-navigation-marker]')?.getAnimations().length||0);
 const aligned=()=>page.evaluate(()=>{const marker=document.querySelector('[data-navigation-marker]'),item=document.querySelector('[aria-current="page"]');if(!marker||!item)return false;const a=marker.getBoundingClientRect(),b=item.getBoundingClientRect();return ['x','y','width','height'].every(key=>Math.abs(a[key]-b[key])<1);});
 check(await page.locator('[data-navigation-marker]').count()===1,'Initial render has one marker');
 check(await animations()===0,'Initial render does not animate');
 await page.evaluate(()=>drawNavigation('home'));
 check(await animations()===1,'DOM replacement animates changed key');
 check(await page.locator('[data-school-view="home"] .nav-label').evaluate(n=>getComputedStyle(n).transform==='none'),'Selected label stays in place');
 check(await page.locator('[data-navigation-marker]').getAttribute('aria-hidden')==='true','Marker hidden from accessibility tree');
 check(await page.locator('[data-navigation-marker]').evaluate(n=>getComputedStyle(n).pointerEvents==='none'),'Marker cannot intercept pointer');
 await page.evaluate(()=>drawNavigation('search'));
 check(await page.locator('[data-navigation-marker]').count()===1&&await animations()===1,'Quick navigation cancels old marker');
 await page.waitForTimeout(260);check(await aligned(),'Marker reaches selected item');
 await page.evaluate(()=>drawNavigation('search'));check(await animations()===0,'Same key refresh does not replay');
 await page.locator('[data-sidebar-toggle]').focus();await page.keyboard.press('Enter');
 await page.waitForTimeout(90);check(await aligned(),'Marker follows intermediate collapse width');
 await page.waitForTimeout(220);check(await aligned(),'Marker follows collapsed rail');
 check(await page.locator('[data-sidebar-toggle]').evaluate(n=>n===document.activeElement),'Toggle retains keyboard focus');
 await page.locator('[data-school-view="home"]').focus();await page.keyboard.press('Enter');
 check(await animations()===1,'Keyboard navigation animates');await page.waitForTimeout(260);
 await page.evaluate(()=>drawNavigation('grades'));await page.waitForTimeout(260);
 check(await aligned(),'Expanded more feature aligns');
 await page.setViewportSize({width:1280,height:300});await page.waitForTimeout(50);
 await page.locator('.school-nav').evaluate(n=>n.scrollTop+=n.querySelector('[aria-current="page"]').getBoundingClientRect().top-n.getBoundingClientRect().top-100);await page.waitForTimeout(50);
 check(await aligned(),'Marker follows sidebar scroll');
 for(const theme of ['dark','light','ocean','forest','rose','amber','midnight','slate','notebook','lavender','brick','teal','mono']){
  await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;drawNavigation('today');},theme);await page.waitForTimeout(260);
  check(await aligned(),theme+': desktop marker aligns');
  await page.setViewportSize({width:390,height:800});await page.waitForTimeout(40);
  await page.evaluate(()=>drawNavigation('home'));check(await animations()===1,theme+': mobile selection animates');
  await page.waitForTimeout(260);check(await aligned(),theme+': mobile marker aligns');
  await page.locator('.nav-more summary').click();
  await page.locator('[data-school-view="grades"]').click();
  await page.locator('.nav-more summary').click();await page.waitForTimeout(40);
  check(await aligned(),theme+': mobile more panel marker aligns');
  await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(40);
 }
 await page.evaluate(()=>drawNavigation('search'));check(await animations()===1,'Selection animation starts before preference change');
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(30);
 check(await animations()===0&&await aligned(),'Preference change cancels running motion');
 await page.evaluate(()=>drawNavigation('today'));
 check(await animations()===0&&await aligned(),'Reduced motion skips animation');
 await page.evaluate(()=>drawNavigation('home','motion-b'));check(await animations()===0,'Account switch resets motion history');
 await page.evaluate(()=>{document.querySelector('#app').innerHTML='<main>公告</main>';sidebar.syncSidebarNavigation(document.querySelector('#app'),'motion-b');});
 check(await page.locator('[data-navigation-marker],.sidebar-tooltip').count()===0,'Missing sidebar cleans marker and tooltip');
 await page.evaluate(()=>drawNavigation('home','motion-b'));check(await animations()===0,'Missing sidebar resets history');
 await page.evaluate(()=>sidebar.syncSidebarNavigation(document.querySelector('#app'),null));
 check(await page.locator('[data-navigation-marker],.sidebar-tooltip').count()===0,'Logout cleans marker and tooltip');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.addInitScript(()=>{const original=Element.prototype.animate;window.navigationCalls=[];Element.prototype.animate=function(frames,options){if(this.hasAttribute('data-navigation-marker'))navigationCalls.push({frames,options});return original.call(this,frames,options);};});
 await page.route('**/preview-api/**',async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api','');let body=[];
  if(path==='/me')body={id:'motion-real',role:'admin',display_name:'Motion fixture',theme:'dark'};
  if(path==='/school/permissions')body={permissions:{publish:true,homework:true,records:true,reports:true,accounts:true,site_settings:true}};
  if(path==='/school/preferences')body={favorites:[]};
  if(path==='/school/mailboxes')body=[{id:'verified',verified:true,locked:true,address:'fixture@example.test'}];
  if(path==='/school/today')body={date:'2026-11-29T00:00:00Z',day:'2026-11-29',unread:0,overview:{},announcements:[],activities:[],homework:[],records:[]};
  if(path==='/public/auth-config')body={firebase:{enabled:false}};
  if(path==='/public/banner')body={enabled:false,content:''};
  await route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://127.0.0.1:4173/?navigation-motion=1#/admin/login');
 await page.locator('#school-page h1').waitFor();await page.waitForTimeout(750);
 check(await aligned()&&await animations()===0,'Real Today starts aligned without selection replay');
 await page.locator('.school-nav [data-school-view="home"]').click();await page.locator('#search').waitFor();
 check(await page.evaluate(()=>navigationCalls.length)===1,'Real Today to Announcements animates');
 await page.locator('.school-nav [data-school-view="search"]').focus();await page.keyboard.press('Enter');
 await page.locator('.school-nav [data-school-view="search"][aria-current="page"]').waitFor();
 check(await page.evaluate(()=>navigationCalls.length)===2,'Real Announcements to Search keyboard navigation animates');
 await page.waitForTimeout(350);check(await aligned(),'Real asynchronous feature mount leaves marker aligned');
 await page.waitForTimeout(350);check(await page.evaluate(()=>navigationCalls.length)===2,'Real refresh does not replay selection');
 return {passed:checks.length};
}
