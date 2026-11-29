async page=>{
 const checks=[],check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 await page.unroute('**/preview-api/**');await page.context().unroute('**/preview-api/**');
 let release;const pending=new Promise(resolve=>release=resolve);
 const profile={id:'fixture-admin',role:'admin',display_name:'Fixture Admin',theme:'dark'};
 await page.route('**/preview-api/**',async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api','');let body=[];
  if(path==='/me'){await pending;body=profile;}
  if(path==='/public/auth-config')body={firebase:{enabled:false}};
  if(path==='/public/banner')body={enabled:false,content:''};
  if(path==='/school/permissions')body={permissions:{publish:true,homework:true,records:true,accounts:true,site_settings:true}};
  if(path==='/school/preferences')body={favorites:[]};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1280,height:900});
 await page.goto('http://127.0.0.1:4173/?xr-boot='+Date.now()+'#/admin/login');
 await page.locator('.video-boot-mark').waitFor();
 check(await page.locator('#login-form').count()===0,'Remembered startup never exposes editable login form');
 check(await page.locator('.boot-screen').getAttribute('role')==='status','Boot retains accessible real loading status');
 check(await page.locator('.video-boot-mark rect').evaluate(node=>getComputedStyle(node).animationName)==='video-boot-draw','704 outline uses drawing animation');
 await page.locator('.video-boot-mark').evaluate(node=>node.getAnimations({subtree:true}).forEach(animation=>animation.pause()));
 await page.screenshot({path:'.taste-skill/code-xr-boot-desktop.png'});
 await page.setViewportSize({width:320,height:720});
 const themes=await page.evaluate(async()=>{const {themes}=await import('/src/personalization.js');return themes.map(theme=>theme.id);});
 for(const theme of themes){await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),theme+' boot fits 320px');}
 await page.evaluate(()=>document.documentElement.dataset.theme='dark');await page.screenshot({path:'.taste-skill/code-xr-boot-mobile.png'});
 await page.emulateMedia({reducedMotion:'reduce'});
 check(await page.locator('.video-boot-mark rect').evaluate(node=>getComputedStyle(node).animationName)==='none'&&await page.locator('.video-boot-mark rect').evaluate(node=>getComputedStyle(node).strokeDashoffset)==='0px','Reduced motion shows complete static mark');
 await page.emulateMedia({reducedMotion:'no-preference'});release();
 await page.locator('.topbar').waitFor();
 check(await page.locator('.video-boot-mark').count()===0,'Real session response replaces boot without waiting for paused animation');
 check(await page.locator('main').getAttribute('data-video-scope').then(value=>value.includes(profile.id)),'Motion scope separates current account');
 const integration=await page.evaluate(async()=>{
  const {mountSchool,disposeSchool}=await import('/src/school.js'),{cloud}=await import('/src/cloud.js');
  const original=cloud.school,animate=Element.prototype.animate,calls=[];let pendingRecords=2;
  Element.prototype.animate=function(frames,options){if(this.hasAttribute('data-video-metric'))calls.push(this.dataset.videoMetric);return animate.call(this,frames,options);};
  cloud.school=async()=>({date:'2026-11-29T00:00:00Z',day:'2026-11-29',overview:{pending_records:pendingRecords,drafts:1,scheduled:2,pending_reports:3,active_accounts:20,disabled_accounts:0},announcements:[],activities:[],homework:[],records:[]});
  const node=document.createElement('section');node.dataset.videoScope='fixture-admin:today';document.body.append(node);
  const mount=()=>mountSchool({node,user:{id:'fixture-admin',role:'admin',permissions:{records:true,publish:true,reports:true}},view:'today',notify:()=>{},navigate:()=>{}});
  try{await mount();await new Promise(requestAnimationFrame);pendingRecords=6;await mount();await new Promise(requestAnimationFrame);return {count:node.querySelector('[data-video-metric]').textContent,calls};}
  finally{disposeSchool();node.remove();cloud.school=original;Element.prototype.animate=animate;}
 });
 check(integration.count==='6','Actual today screen exposes final server statistic');
 check(integration.calls.filter(key=>key==='待補交紀錄').length===1,'Actual today reload animates changed statistic once');
 return {passed:checks.length,checks};
}
