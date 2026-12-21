async page=>{
 const checks=[],check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label);};
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true}));
 let savedTheme='dark';
 const profile=()=>({id:'glass-fixture',role:'admin',display_name:'玻璃介面測試',theme:savedTheme});
 await page.route('**/preview-api/**',async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api','');let body=[];
  if(path==='/me'){if(route.request().method()==='PATCH')savedTheme=route.request().postDataJSON().theme;body=profile();}
  if(path==='/school/permissions')body={permissions:{publish:true,homework:true,records:true,reports:true,accounts:true,site_settings:true}};
  if(path==='/school/preferences')body={favorites:[]};
  if(path==='/school/mailboxes')body=[{id:'verified',verified:true,locked:true,address:'fixture@example.test'}];
  if(path==='/school/today')body={date:'2026-11-29T00:00:00Z',day:'2026-11-29',unread:2,overview:{pending_records:3,drafts:1,scheduled:2,pending_reports:0,active_accounts:32,disabled_accounts:1},announcements:[{id:'glass-announcement',title:'班級事項與今日提醒',category:'general'}],activities:[],homework:[],records:[]};
  if(path==='/public/auth-config')body={firebase:{enabled:false}};
  if(path==='/public/banner')body={enabled:false,content:''};
  await route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://127.0.0.1:4173/?glass-test=1#/admin/login');
 await page.locator('#school-page h1').waitFor();
 check(await page.locator('html').getAttribute('data-style')!=="liquid-glass",'Default remains unchanged');
 await page.locator('#open-settings').click();
 await page.locator('[data-theme-choice="liquid-glass"]').click();
 await page.locator('#liquid-refraction').waitFor({state:'attached'});
 check(await page.locator('html').getAttribute('data-style')==='liquid-glass','Glass style enabled');
 check(await page.locator('html').getAttribute('data-theme')==='dark','Dark optics selected');
 await page.locator('[data-glass-mode="light"]').click();
 check(await page.locator('html').getAttribute('data-theme')==='light','Light optics selected');
 await page.locator('#save-profile').click();
 check(savedTheme==='liquid-glass-light','Light mode sent to server');
 await page.reload();await page.locator('.topbar').waitFor();
 check(await page.locator('html').getAttribute('data-theme')==='light','Saved mode restored');
 for(const width of [360,768,1440]){await page.setViewportSize({width,height:900});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No page overflow '+width);}
 await page.emulateMedia({reducedMotion:'reduce'});
 check(await page.locator('.ambient-wallpaper i').first().evaluate(n=>getComputedStyle(n).animationName==='none'),'Reduced motion stops wallpaper');
 return {passed:checks.length};
}
