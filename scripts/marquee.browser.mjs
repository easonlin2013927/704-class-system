async page=>{
 const checks=[],check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 let loggedIn=false,theme='dark',content='班級最新消息：請記得查看今天的作業與活動。';
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true}));
 await page.route('**/preview-api/**',async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api','');let body=[],status=200;
  if(path==='/me'){status=loggedIn?200:401;body=loggedIn?{id:'marquee-fixture',role:'admin',display_name:'測試',theme}:{message:'請登入'};}
  if(path==='/public/banner')body={enabled:false,content:'',marqueeEnabled:true,marquee:content};
  if(path==='/public/auth-config')body={firebase:{enabled:false}};
  if(path==='/school/permissions')body={permissions:{site_settings:true}};
  if(path==='/school/preferences')body={favorites:[]};
  if(path==='/school/mailboxes')body=[{id:'verified',verified:true}];
  if(path==='/school/today')body={date:'2026-11-30T00:00:00Z',day:'2026-11-30',overview:{},announcements:[],homework:[],records:[],activities:[]};
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 const banner=page.locator('.site-marquee');
 const position=()=>banner.locator(':scope > span').evaluate(n=>(n.firstElementChild||n).getBoundingClientRect().x);
 const moving=async label=>{await page.mouse.move(0,950);await page.waitForTimeout(80);const before=await position();await page.waitForTimeout(300);check(Math.abs(await position()-before)>2,label);};
 await page.setViewportSize({width:1440,height:960});await page.emulateMedia({reducedMotion:'no-preference'});
 for(const role of ['admin','teacher','student']){
  await page.goto('http://127.0.0.1:4173/?marquee-test='+Date.now()+'#/'+role+'/login');await banner.waitFor();
  await moving(role+' login marquee moves');check(await banner.innerText()==='最新消息\n'+content,role+' text appears once');
 }
 loggedIn=true;await page.goto('http://127.0.0.1:4173/?marquee-test=dashboard#/admin/login');await page.locator('#school-page h1').waitFor();await banner.waitFor();await moving('Authenticated marquee moves');
 await page.locator('[data-school-view="home"]').click();await banner.waitFor();await moving('Marquee moves after navigation');
 await banner.hover();const before=await position();await page.waitForTimeout(300);check(Math.abs(await position()-before)<1,'Hover pauses marquee');
 await page.mouse.move(0,950);await banner.focus();const focused=await position();await page.waitForTimeout(300);check(Math.abs(await position()-focused)<1,'Keyboard focus pauses marquee');
 await page.locator('[data-home]').first().focus();await moving('Leaving focus resumes marquee');
 const themes=await page.evaluate(async()=>(await import('/src/personalization.js')).themes.map(theme=>theme.id));
 for(const value of themes){
  await page.evaluate(value=>document.documentElement.dataset.theme=value,value);await moving(value+' retains marquee motion');
 }
 await page.setViewportSize({width:390,height:960});await moving('Mobile marquee moves');check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile has no horizontal overflow');
 await page.emulateMedia({reducedMotion:'reduce'});check(await banner.locator('[data-marquee-text]').evaluate(n=>getComputedStyle(n).animationName==='none'),'Reduced motion disables loop');
 content=('長公告內容測試，請完整閱讀。'.repeat(60))+' <img src=x onerror=alert(1)>';
 await page.reload();await banner.waitFor();check(await banner.locator('[data-marquee-text]').textContent()===content,'Long announcement remains complete and text is escaped');check(await banner.locator('img').count()===0,'Announcement cannot inject HTML');
 check(await banner.locator('[data-marquee-text]').evaluate(n=>{const text=n.getBoundingClientRect(),viewport=n.parentElement.getBoundingClientRect();return text.width<=viewport.width+1&&text.height>40;}),'Reduced motion wraps entire long announcement');
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Long announcement stays within mobile viewport');
 await page.screenshot({path:'.taste-skill/marquee-reduced-mobile.png'});await page.emulateMedia({reducedMotion:'no-preference'});await moving('Long announcement resumes when motion is enabled');
 return {passed:checks.length};
}
