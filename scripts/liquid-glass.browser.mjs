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
 check(await page.evaluate(async()=>{const {themes}=await import('/src/personalization.js?t='+Date.now());return themes.length===14&&themes[0].id==='dark'&&themes.at(-1).id==='liquid-glass';}),'14 themes preserve default and append Liquid Glass');
 await page.locator('#open-settings').click();await page.locator('[data-theme-choice="liquid-glass"]').click();
 check(await page.locator('html').getAttribute('data-theme')==='liquid-glass','Settings previews Liquid Glass');
 await Promise.all([page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/me')&&response.request().method()==='PATCH'),page.locator('#profile-form .primary-button').click()]);
 check(savedTheme==='liquid-glass','Personalization save sends new theme to profile API');await page.locator('#save-profile').waitFor();await page.reload();await page.locator('.topbar').waitFor();check(await page.locator('html').getAttribute('data-theme')==='liquid-glass','Saved theme restores after reload');
 for(const scheme of ['light','dark']){
  await page.emulateMedia({colorScheme:scheme});
  for(const width of [1440,1024,768,390]){
   await page.setViewportSize({width,height:960});await page.locator('[data-home]').first().click();await page.locator('#school-page h1').waitFor();await page.waitForTimeout(400);
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${scheme} ${width}: no horizontal overflow`);
   check(await page.locator('.topbar').evaluate(n=>getComputedStyle(n).backdropFilter.includes('blur')),`${scheme} ${width}: chrome has native glass`);
   check(await page.locator('.today-overview').evaluate(n=>getComputedStyle(n).backdropFilter==='none'),`${scheme} ${width}: content has no stacked glass`);
   check(await page.locator('.topbar').evaluate(n=>{const box=n.getBoundingClientRect();return [...n.querySelectorAll('button,a')].filter(node=>node.getClientRects().length).every(node=>{const r=node.getBoundingClientRect();return r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.right<=innerWidth+1;});}),`${scheme} ${width}: header controls stay on one visible row`);
   if(width>920)check(await page.locator('.today-grid').evaluate(n=>{const cards=[...n.children].filter(node=>node.matches('.editor-card'));return cards.length<2||Math.abs(cards[0].getBoundingClientRect().top-cards[1].getBoundingClientRect().top)<1;}),`${scheme} ${width}: content card edges align`);
   if(width>920){
    const nav=page.locator('.school-nav'),toggle=page.locator('[data-sidebar-toggle]');
    if(await toggle.getAttribute('aria-expanded')!=='true'){await toggle.click();await page.waitForTimeout(300);}
    const before=await toggle.boundingBox();check(Math.abs((await nav.boundingBox()).width-248)<1,`${scheme} ${width}: expanded sidebar 248`);
    await toggle.click();await page.waitForTimeout(300);const after=await toggle.boundingBox();
    check(Math.abs((await nav.boundingBox()).width-72)<1&&Math.abs(before.x-after.x)<1&&Math.abs(before.y-after.y)<1,`${scheme} ${width}: collapsed sidebar 72 with fixed toggle`);
   }else check(await page.locator('.school-nav [data-school-view="today"]').isVisible(),`${scheme} ${width}: mobile navigation visible`);
   await page.screenshot({path:`.taste-skill/liquid-glass-${scheme}-${width}.png`});
  }
 }
 await page.setViewportSize({width:1440,height:960});await page.locator('#open-settings').click();
 await page.screenshot({path:'.taste-skill/liquid-glass-settings.png'});
 await page.locator('[data-settings-tab="account"]').click();await page.locator('#nickname').focus();check(await page.locator('#nickname').evaluate(n=>getComputedStyle(n).outlineStyle!=='none'),'Form keyboard focus visible');
 await page.locator('[data-home]').first().click();await page.locator('#school-page h1').waitFor();await page.locator('[data-today-create="homework"]').click();await page.locator('dialog[open]').waitFor();
 check(await page.locator('dialog[open]').evaluate(n=>getComputedStyle(n).borderRadius==='28px'&&getComputedStyle(n).backdropFilter.includes('blur')),'Dialog uses regular glass');
 await page.screenshot({path:'.taste-skill/liquid-glass-dialog.png'});await page.keyboard.press('Escape');
 await page.emulateMedia({reducedMotion:'reduce'});check(await page.locator('.school-nav').evaluate(n=>getComputedStyle(n).transitionDuration==='0s'),'Reduced motion respected');
 await page.emulateMedia({forcedColors:'active'});check(await page.locator('.topbar').evaluate(n=>getComputedStyle(n).backdropFilter==='none'),'Forced colors removes glass');
 check(await page.evaluate(()=>{const probe=document.createElement('span');probe.style.cssText='background:Highlight;color:HighlightText;forced-color-adjust:none';document.body.append(probe);const expected=getComputedStyle(probe),marker=getComputedStyle(document.querySelector('[data-navigation-marker]')),active=getComputedStyle(document.querySelector('.school-nav [aria-current="page"]'));const match=marker.backgroundColor===expected.backgroundColor&&active.color===expected.color;probe.remove();return match;}),'Forced colors keeps current navigation highlight and readable label');
 await page.emulateMedia({forcedColors:'none'});
 const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
 check(await page.evaluate(()=>matchMedia('(prefers-reduced-transparency:reduce)').matches),'Reduced transparency preference is emulated');
 check(await page.locator('.topbar').evaluate(n=>{const s=getComputedStyle(n);return s.backdropFilter==='none'&&!s.backgroundColor.startsWith('rgba');}),'Reduced transparency uses opaque readable chrome');await cdp.send('Emulation.setEmulatedMedia',{features:[]});await cdp.detach();
 await page.evaluate(()=>{document.body.classList.add('has-wallpaper');document.body.style.setProperty('--user-wallpaper','linear-gradient(red,blue)');});
 check(await page.locator('body').evaluate(n=>getComputedStyle(n).backgroundImage.includes('linear-gradient')),'Custom wallpaper preserved');
 return {passed:checks.length,screenshots:10};
}
