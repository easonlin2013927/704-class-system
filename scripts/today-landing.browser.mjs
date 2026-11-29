async page=>{
 const checks=[],check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true}));
 await page.addInitScript(()=>{if(!location.search.includes('preview-entry'))return;const original=Element.prototype.animate;Element.prototype.animate=function(...args){const animation=original.apply(this,args);if(this.classList.contains('video-entry-curtain')){window.previewEntry=animation;animation.pause();animation.currentTime=325;}return animation;};});
 let role='admin',remembered=true,holdFeed=false,releaseFeed,holdPreferences=false,releasePreferences,favorites=[];const profile=()=>({id:'fixture-'+role,role,display_name:'Fixture '+role,theme:'dark'});
 const today={date:'2026-11-29T00:00:00Z',day:'2026-11-29',unread:0,overview:{pending_records:0,drafts:0,scheduled:0,pending_reports:0,active_accounts:4,disabled_accounts:0},announcements:[],activities:[],homework:[],records:[]};
 await page.route('**/preview-api/**',async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api','');let body=[],status=200;
  if(path==='/me'){status=remembered?200:401;body=remembered?profile():{message:'請登入'};}
  if(path==='/login')body={token:'fixture-token',profile:profile(),remembered:true};
  if(path==='/school/permissions')body={permissions:role==='student'?{}:{publish:true,homework:true,records:true,reports:true,accounts:role==='admin',site_settings:role==='admin'}};
  if(path==='/school/preferences'){if(holdPreferences)await new Promise(resolve=>releasePreferences=resolve);body={favorites};}
  if(path==='/school/mailboxes')body=[{id:'verified',verified:true,locked:true,address:'fixture@example.test'}];
  if(path==='/school/today')body=today;
  if(path==='/public/auth-config')body={firebase:{enabled:false}};
  if(path==='/public/banner')body={enabled:false,content:''};
  if(path==='/announcements'&&holdFeed)await new Promise(resolve=>releaseFeed=resolve);
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.setViewportSize({width:1440,height:960});
 const open=()=>page.goto('http://127.0.0.1:4173/?landing='+Date.now()+'#/'+(role==='assistant'?'teacher':role)+'/login');
 for(const value of ['admin','teacher','assistant','student'])for(const restore of [true,false]){
  role=value;remembered=restore;await open();
  if(!restore){await page.locator('#login-form [name=account]').fill('fixture');await page.locator('#login-form [name=password]').fill('fixture-password');await page.locator('#login-form [type=submit]').click();}
  await page.locator('.topbar').waitFor();
  check(await page.locator('.school-nav [data-school-view=today]').getAttribute('aria-current')==='page',value+(restore?' remembered':' manual')+' lands on Today');
  await page.locator('#school-page h1').filter({hasText:'今天'}).waitFor();
  check((await page.locator('#school-page').innerText()).includes(value==='student'?'我的今天':value==='assistant'?'小老師協作':value==='teacher'?'教師總覽':'管理員總覽'),value+' keeps role-specific Today');
 }
 role='admin';remembered=true;
 await page.goto('http://127.0.0.1:4173/?preview-entry=1#/admin/login');await page.locator('#school-page h1').waitFor();
 check(await page.locator('.video-entry-curtain').count()===1,'Real Today entrance keeps full viewport diagonal curtain at midpoint');await page.screenshot({path:'.taste-skill/today-diagonal-mid.png'});
 await page.evaluate(()=>previewEntry.finish());await page.locator('.video-entry-curtain').waitFor({state:'detached'});check(await page.locator('.school-nav [data-school-view=today]').getAttribute('aria-current')==='page','Real diagonal entrance completes on Today');
 await open();await page.locator('#school-page h1').waitFor();
 await page.locator('.school-nav [data-school-view=home]').click();await page.locator('#search').waitFor();check(await page.locator('#search').count()===1,'Announcements retain their own navigation');
 await page.locator('[data-home]').first().click();await page.locator('#school-page h1').filter({hasText:'今天'}).waitFor();check(await page.locator('.school-nav [data-school-view=today]').getAttribute('aria-current')==='page','Header home returns to Today');
 await page.screenshot({path:'.taste-skill/today-entry-desktop.png'});
 await page.locator('[data-sidebar-toggle]').click();await page.waitForFunction(()=>document.querySelector('.school-nav').getBoundingClientRect().width<=73);
 await page.screenshot({path:'.taste-skill/today-entry-collapsed.png'});
 await page.locator('.school-nav [data-school-view=home]').click();await page.locator('#search').waitFor();check(await page.locator('[data-sidebar-toggle]').getAttribute('aria-expanded')==='false','Collapsed sidebar persists across actual page navigation');
 await page.locator('[data-home]').first().click();await page.locator('#school-page h1').waitFor();await page.locator('[data-sidebar-toggle]').click();
 role='admin';remembered=true;holdFeed=true;await open();await page.locator('#school-page h1').waitFor();
 await page.locator('.school-nav [data-school-view=home]').click();await page.locator('#search').waitFor();releaseFeed?.();await page.waitForTimeout(50);check(await page.locator('#search').count()===1,'Late login data preserves user navigation to Announcements');holdFeed=false;
 favorites=['honors'];await open();await page.locator('#school-page h1').waitFor();await page.locator('[data-sidebar-toggle]').click();await page.locator('.nav-primary [data-nav-key=honors]').waitFor();check(await page.locator('[data-sidebar-toggle]').getAttribute('aria-expanded')==='false','Early first click survives entry cancellation and ready favorites');
 holdPreferences=true;await open();await page.locator('#school-page h1').waitFor();await page.locator('[data-sidebar-toggle]').click();releasePreferences?.();
 await page.locator('.nav-primary [data-nav-key=honors]').waitFor();check(await page.locator('[data-sidebar-toggle]').evaluate(node=>node===document.activeElement),'Late favorites update preserves focused sidebar toggle');check(await page.locator('[data-sidebar-toggle]').getAttribute('aria-expanded')==='false','Late favorites update preserves collapsed state');holdPreferences=false;
 await page.locator('#logout').click();await page.locator('#login-form').waitFor();await page.locator('#login-form [name=account]').fill('fixture');await page.locator('#login-form [name=password]').fill('fixture-password');await page.locator('#login-form [type=submit]').click();await page.locator('[data-sidebar-toggle]').waitFor();check(await page.locator('[data-sidebar-toggle]').getAttribute('aria-expanded')==='true','Same account fresh login resets sidebar');
 await page.locator('#school-page h1').waitFor();await page.locator('.nav-more').evaluate(node=>node.open=true);await page.locator('[data-school-view=board]').focus();await page.locator('[data-school-view=board]').click();await page.locator('.board-scene-shell').waitFor();
 check(await page.locator('.sidebar-tooltip').count()===0,'Fullscreen board cleans tooltip from removed sidebar');
 await open();await page.locator('#school-page h1').waitFor();await page.setViewportSize({width:390,height:844});
 check(!(await page.locator('[data-sidebar-toggle]').isVisible()),'Mobile retains original navigation without desktop collapse toggle');
 check(await page.locator('[data-video-search] .video-search-symbol').isVisible(),'Mobile header uses search icon without wrapped label');
 for(const theme of ['dark','light']){await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),theme+' real Today screen fits mobile');await page.screenshot({path:'.taste-skill/today-entry-mobile-'+theme+'.png'});}
 return {passed:checks.length,checks};
}
