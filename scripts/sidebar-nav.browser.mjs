async page=>{
 const checks=[],check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 await page.goto('http://127.0.0.1:4173/');
 await page.setViewportSize({width:1280,height:800});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(async()=>{
  window.school=await import('/src/school.js');
  window.sidebar=await import('/src/sidebar-nav.js');
  document.body.innerHTML='<div id="app"></div>';
  const link=document.createElement('link');link.rel='stylesheet';link.href='/src/sidebar-nav.css';document.head.append(link);
  window.sidebarUser={id:'sidebar-a',role:'student',permissions:{},favorites:[]};
  window.drawSidebar=(current='today',id='sidebar-a')=>{
   document.querySelector('#app').innerHTML='<header class="topbar">704</header>'+school.schoolNav(sidebarUser,current)+'<main><h1>今天</h1><button id="content-focus">內容</button></main>';
   sidebar.syncSidebarNavigation(document.querySelector('#app'),id);
  };
  drawSidebar();
 });
 await page.waitForTimeout(100);
 const toggle=page.locator('[data-sidebar-toggle]'),nav=page.locator('.school-nav');
 check(await toggle.isVisible(),'Desktop toggle visible');
 check(await toggle.getAttribute('aria-controls')==='school-navigation','Toggle identifies navigation');
 check(await toggle.getAttribute('aria-expanded')==='true','Sidebar starts expanded');
 const expanded=await nav.evaluate(n=>n.getBoundingClientRect().width);
 const togglePosition=()=>toggle.evaluate(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y};});
 const expandedPosition=await togglePosition();
 const staysAtLeft=async label=>{const position=await togglePosition();check(Math.abs(position.x-expandedPosition.x)<.5&&Math.abs(position.y-expandedPosition.y)<.5,label);};
 const threeHorizontalLines=()=>toggle.locator('svg').evaluate(n=>n.getAttribute('aria-hidden')==='true'&&n.querySelectorAll('line').length===3&&[...n.querySelectorAll('line')].every(line=>line.getAttribute('y1')===line.getAttribute('y2')&&Number(line.getAttribute('x2'))>Number(line.getAttribute('x1'))));
 check(expandedPosition.x<30,'Expanded toggle stays on left edge');
 check(await threeHorizontalLines(),'Expanded icon has three horizontal lines');
 const expandedLines=await toggle.locator('svg line').evaluateAll(lines=>lines.map(n=>getComputedStyle(n).transform));
 await toggle.focus();await page.keyboard.press('Enter');
 await page.waitForTimeout(80);
 const middle=await nav.evaluate(n=>n.getBoundingClientRect().width);
 check(middle>74&&middle<expanded-2,'Collapse has intermediate width');
 await staysAtLeft('Toggle position fixed during collapse');
 check(await toggle.locator('svg').evaluate(n=>getComputedStyle(n).transform==='none'),'Hamburger does not rotate');
 check(await toggle.locator('svg line').evaluateAll(lines=>lines.every(n=>getComputedStyle(n).transitionDuration==='0.24s')),'Hamburger lines animate for 240ms');
 check(JSON.stringify(await toggle.locator('svg line').evaluateAll(lines=>lines.map(n=>getComputedStyle(n).transform)))!==JSON.stringify(expandedLines),'Hamburger lines animate during collapse');
 await page.waitForTimeout(300);
 check(Math.abs(await nav.evaluate(n=>n.getBoundingClientRect().width)-72)<1,'Collapsed rail is 72px');
 await staysAtLeft('Toggle position fixed when collapsed');
 check(await threeHorizontalLines(),'Collapsed icon has three horizontal lines');
 const collapsedLines=await toggle.locator('svg line').evaluateAll(lines=>lines.map(n=>getComputedStyle(n).transform));
 check(JSON.stringify(collapsedLines)!==JSON.stringify(expandedLines),'Collapsed hamburger changes line lengths and positions');
 check(await toggle.getAttribute('aria-label')==='展開功能導覽','Collapsed toggle accessible name');
 check(await toggle.getAttribute('data-tooltip')==='展開功能導覽','Toggle tooltip follows current action');
 check(await toggle.evaluate(n=>n===document.activeElement),'Keyboard focus remains on toggle');
 check(await page.getByRole('button',{name:'今天',exact:true}).evaluate(n=>(n.title||n.dataset.tooltip)==='今天'),'Collapsed item retains name and tooltip');
 await page.getByRole('button',{name:'今天',exact:true}).focus();
 check(await page.locator('.sidebar-tooltip').textContent()==='今天','Keyboard focus shows readable tooltip');
 check(await page.locator('.sidebar-tooltip').evaluate(n=>{const r=n.getBoundingClientRect(),nav=document.querySelector('.school-nav').getBoundingClientRect();return r.left>=nav.right&&r.right<=innerWidth&&!n.hidden;}),'Tooltip escapes sidebar clipping');
 await page.keyboard.press('Escape');check(await page.locator('.sidebar-tooltip').isHidden(),'Escape dismisses tooltip');
 check(await page.locator('[data-school-view="today"]').getAttribute('aria-current')==='page','Current item retained');
 await page.locator('.nav-more summary').click();
 check(await page.locator('[data-school-view="grades"]').isVisible(),'More features work collapsed');
 await page.evaluate(()=>drawSidebar('grades'));
 check(await toggle.getAttribute('aria-expanded')==='false','Navigation preserves collapsed state');
 await toggle.focus();await page.keyboard.press('Space');await page.waitForTimeout(80);
 const expanding=await nav.evaluate(n=>n.getBoundingClientRect().width);
 check(expanding>74&&expanding<expanded-2,'Expand has intermediate width');
 await staysAtLeft('Toggle position fixed during expansion');
 await page.waitForTimeout(300);
 check(await toggle.getAttribute('aria-expanded')==='true','Space expands sidebar');
 await staysAtLeft('Toggle position fixed when expanded');
 check(JSON.stringify(await toggle.locator('svg line').evaluateAll(lines=>lines.map(n=>getComputedStyle(n).transform)))===JSON.stringify(expandedLines),'Expanded hamburger restores line lengths and positions');
 await toggle.click();await page.waitForTimeout(280);
 const themes=['dark','light','ocean','forest','rose','amber','midnight','slate','notebook','lavender','brick','teal','mono'];
 for(const theme of themes){
  await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:800});await page.waitForTimeout(width>920?270:30);
   check(await toggle.isVisible()=== (width>920),`${theme} ${width}: toggle breakpoint`);
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${theme} ${width}: no horizontal overflow`);
   check(await nav.isVisible(),`${theme} ${width}: navigation visible`);
   if(width>920){
    check(Math.abs(await nav.evaluate(n=>n.getBoundingClientRect().width)-72)<1,`${theme}: desktop collapsed state restored`);
    await page.mouse.move(600,500);await page.getByRole('button',{name:'今天',exact:true}).hover();
    check(await page.locator('.sidebar-tooltip').evaluate(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return !n.hidden&&r.left>=72&&r.right<=innerWidth&&s.color!==s.backgroundColor;}),`${theme}: hover tooltip visible outside rail`);
   }
   else check(await page.locator('[data-school-view="today"] .nav-label').evaluate(n=>getComputedStyle(n).opacity==='1'),`${theme} ${width}: mobile labels visible`);
  }
 }
 await page.evaluate(()=>{sidebar.syncSidebarNavigation(document.querySelector('#app'),'sidebar-b');sidebar.syncSidebarNavigation(document.querySelector('#app'),'sidebar-b');});
 await page.waitForTimeout(280);
 check(await toggle.getAttribute('aria-expanded')==='true','Account change resets collapse');
 await toggle.click();await page.waitForTimeout(280);
 check(await toggle.getAttribute('aria-expanded')==='false','Repeated sync binds one toggle handler');
 await page.emulateMedia({reducedMotion:'reduce'});
 await toggle.click();
 check(await nav.evaluate(n=>getComputedStyle(n.closest('#app')).transitionDuration==='0s'),'Reduced motion skips sidebar transition');
 check(await toggle.locator('svg').evaluate(n=>getComputedStyle(n).transitionDuration==='0s'),'Reduced motion skips icon transition');
 check(await toggle.locator('svg line').evaluateAll(lines=>lines.length===3&&lines.every(n=>getComputedStyle(n).transitionDuration==='0s')),'Reduced motion skips line transitions');
 await page.evaluate(()=>sidebar.syncSidebarNavigation(document.querySelector('#app'),null));
 await page.evaluate(()=>drawSidebar());
 check(await toggle.getAttribute('aria-expanded')==='true','Logout resets account state');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.setViewportSize({width:1280,height:300});
 for(const theme of themes){
  await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;drawSidebar('grades');},theme);
  await page.waitForTimeout(280);
  const beforeScroll=await togglePosition();
  const fixedAfterScroll=async label=>{const position=await togglePosition();check(Math.abs(position.x-beforeScroll.x)<.5&&Math.abs(position.y-beforeScroll.y)<.5,`${theme}: ${label}`);};
  check(await nav.evaluate(n=>{n.scrollTop=n.scrollHeight;return n.scrollHeight>n.clientHeight&&n.scrollTop>0;}),`${theme}: short desktop sidebar really scrolls`);
  await fixedAfterScroll('Scrolled expanded toggle stays fixed');
  check(await toggle.evaluate(n=>{const s=getComputedStyle(n);return s.position==='sticky'&&Number(s.zIndex)>0&&!s.backgroundColor.includes('rgba');}),`${theme}: sticky toggle has opaque background`);
  await toggle.click();await page.waitForTimeout(80);
  await fixedAfterScroll('Scrolled toggle stays fixed during collapse');
  await page.waitForTimeout(280);
  await fixedAfterScroll('Scrolled collapsed toggle stays fixed');
  await nav.evaluate(n=>n.scrollTop=n.scrollHeight);
  await toggle.click();await page.waitForTimeout(80);
  await fixedAfterScroll('Scrolled toggle stays fixed during expansion');
  await page.waitForTimeout(280);
  await fixedAfterScroll('Scrolled expanded toggle restores fixed position');
 }
 return {passed:checks.length};
}
