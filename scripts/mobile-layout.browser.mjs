async page=>{
 const issues=[],coverage=[],errors=[];
 const ids=Array.from({length:6},(_,i)=>'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'));
 const students=ids.slice(0,5).map((id,i)=>({id,display_name:'版面測試學生 '+(i+1),nickname:'測試暱稱'}));
 let role='admin',remembered=true;
 const permissions={publish:true,homework:true,grades:true,records:true,reports:true,points:true,subjects:true,accounts:true,site_settings:true,honors:true,board_manage:true,board_reply:true,collections:true,chat_moderation:true};
 page.on('pageerror',error=>errors.push(error.message));
 await page.emulateMedia({reducedMotion:'reduce'});
 const fixture=async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api','');let body=[],status=200;
  if(path==='/me'){status=remembered?200:401;body=remembered?{id:ids[5],role,display_name:'版面測試帳號',theme:'dark'}:{message:'請登入'};}
  else if(path==='/school/permissions'||path.startsWith('/school/permissions/'))body={permissions:role==='student'?{}:permissions};
  else if(path==='/public/banner')body={enabled:false,content:'',marqueeEnabled:false,marquee:''};
  else if(path==='/announcements')body=[{id:ids[0],title:'測試公告與詳細內容',category:'general',content:'<p>測試公告內容</p><table><tr><td>保留表格內容</td></tr></table>',author:'測試教師',audience:'全班',date:'2026-12-03T08:00:00Z',workflow_status:'published'}];
  else if(path==='/settings/banner'||path==='/settings/marquee')body={enabled:false,content:''};
  else if(path==='/school/digest-settings')body={frequency:'off'};
  else if(path==='/school/notification-gate')body={external_enabled:false};
  else if(path==='/public/auth-config')body={firebase:{enabled:false}};
  else if(path==='/account/providers')body={enabled:false,providers:[]};
  else if(path==='/school/preferences')body={favorites:[]};
  else if(path==='/school/mailboxes'||path.startsWith('/school/mail-admin/'))body=[{id:'fixture-mail',address:'fixture@example.test',verified:true,locked:false}];
  else if(path==='/school/today')body={date:'2026-12-03',day:'2026-12-03',unread:1,overview:{pending_records:1,drafts:1,scheduled:1,pending_reports:0,active_accounts:6,disabled_accounts:0},announcements:[],activities:[],homework:[],records:[]};
  else if(path==='/school/subjects')body=[{id:ids[0],name:'國文',active:true}];
  else if(path==='/school/students'||path==='/school/people')body=students;
  else if(path==='/admin/accounts')body=students.map(x=>({...x,role:'student',email:'fixture-student',disabled:false}));
  else if(path==='/school/homework')body=[{id:ids[0],subject_id:ids[0],subject:'國文',author:'教師',title:'測試作業與說明',work_day:'2026-12-03',due_on:'2026-12-04',instructions:'測試作業內容',submission_mode:'check',done:false}];
  else if(path==='/school/honors')body={title:'測試英雄榜',published:true,top_count:5,winners:students.map((s,i)=>({...s,student_id:s.id,rank:i+1})),candidates:students};
  else if(path==='/school/board')body=[{id:ids[0],author_id:ids[0],author_name:'測試學生',content:'這是手機版面測試便條。',created_at:'2026-12-03T08:00:00Z',position_x:.05,position_y:.05,replies:[]}];
  else if(path==='/school/collections')body=[{id:ids[0],title:'測試資料繳收',description:'請繳回同意書',due_on:'2026-12-04',my_status:'missing',submitted:0,missing:5,excluded:0}];
  else if(path==='/school/collections/'+ids[0])body=students.map(s=>({student_id:s.id,display_name:s.display_name,status:'missing'}));
  else if(path==='/school/chat-settings')body={enabled:true};
  else if(path==='/school/presence')body={preference:'online',status:'online'};
  else if(path==='/school/rooms')body=[{id:ids[0],kind:'direct',members:[{id:ids[5],name:'測試帳號'},{id:ids[0],name:'版面測試學生'}],unread_count:0}];
  else if(path.endsWith('/messages'))body=[{id:ids[1],author_id:ids[0],author_name:'測試學生',content:'手機聊天版面測試',created_at:'2026-12-03T08:00:00Z',read_by:[],attachments:[]}];
  else if(path==='/school/points')body=students.map((s,i)=>({...s,points:10-i}));
  else if(path==='/school/notification-settings')body={};
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 };
 await page.route('**/preview-api/**',fixture);
 const open=async()=>{await page.goto('http://127.0.0.1:4173/?mobile-layout='+role+Date.now()+'#/'+role+'/login',{waitUntil:'domcontentloaded'});await page.locator(remembered?'.topbar':'#login-form').waitFor();};
 const audit=async label=>{
  const found=await page.evaluate(()=>{
   const problems=[],visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
   if(document.body.scrollWidth>innerWidth+1)problems.push('page overflow '+document.body.scrollWidth+'/'+innerWidth);
   if(location.pathname.includes('/about/')&&innerWidth<=430){
    const actions=document.querySelector('.hero .actions'),box=actions.getBoundingClientRect();
    for(const button of actions.querySelectorAll('.button')){const rect=button.getBoundingClientRect();if(Math.abs(rect.left-box.left)>1||Math.abs(rect.width-box.width)>1||rect.height>60)problems.push('public login actions need one readable row each');}
   }
   for(const dialog of document.querySelectorAll('dialog[open]')){
    const d=dialog.getBoundingClientRect();
    if(d.left<7||d.right>innerWidth-7||d.top<4||d.bottom>innerHeight-4)problems.push('dialog viewport '+dialog.id+' '+JSON.stringify({x:d.x,y:d.y,w:d.width,h:d.height}));
    if(dialog.scrollWidth>dialog.clientWidth+1)problems.push('dialog horizontal overflow '+dialog.id);
    for(const e of dialog.querySelectorAll('input:not([type=hidden]):not([type=checkbox]),select,textarea,button')){
     if(!visible(e))continue;const r=e.getBoundingClientRect();
     if(!e.matches('.form-dialog>.back-button')&&(r.width<28||r.left<d.left+7||r.right>d.right-7))problems.push('dialog control '+(e.id||e.name||e.textContent.trim()).slice(0,35));
    }
   }
   for(const e of document.querySelectorAll('main input:not([type=hidden]):not([type=checkbox]),main select,main textarea,.topbar button')){
    if(!visible(e)||e.closest('dialog'))continue;const r=e.getBoundingClientRect();
    if(r.width<28||r.left<0||r.right>innerWidth+1)problems.push('control viewport '+(e.id||e.name||e.textContent.trim()).slice(0,35)+' '+Math.round(r.left)+'/'+Math.round(r.width));
   }
   return problems;
  });
  coverage.push(label);issues.push(...found.map(x=>label+': '+x));
 };
 const sizes=[[320,720],[360,780],[390,844],[430,932],[844,390]];
 const review=async label=>{for(const [width,height]of sizes){await page.setViewportSize({width,height});await audit(label+' '+width+'x'+height);}await page.setViewportSize({width:390,height:844});};
 const view=async key=>{if(await page.locator('#board-back').count())await page.locator('#board-back').click();const control=page.locator(`[data-school-view="${key}"]`).first();if(!await control.count())return false;if(!await control.isVisible()){const more=page.locator('.nav-more summary');if(await more.count())await more.click();}await control.click();await page.waitForTimeout(90);return true;};
 const dialog=async(trigger,label)=>{const control=page.locator(trigger).first();if(!await control.count()||!await control.isVisible())return;await control.click();await page.locator('dialog[open]').waitFor();await review(label);await page.keyboard.press('Escape');};
 try{await page.setViewportSize({width:390,height:844});remembered=false;
 for(role of ['student','teacher','assistant','admin']){await open();await review(role+' login');}
 remembered=true;
 for(role of ['student','teacher','assistant','admin']){
  await open();await review(role+' today');
  for(const key of ['home','search','homework','board','honors','collections','points','grades','records','chat','reports','subjects','moderation','adminchat','report-center','chat-safety']){
   if(!await view(key))continue;await review(role+' '+key);

   if(key==='home'){await page.locator('[data-open]').first().click();await review(role+' announcement detail');await page.locator('#back').click();}
   if(key==='homework')await dialog('#open-homework',role+' homework dialog');
   if(key==='records')await dialog('#open-record',role+' record dialog');
   if(key==='board'){await dialog('#board-add',role+' note compose');await dialog('[data-open-note]',role+' note detail');}
   if(key==='honors')await dialog('#edit-honors',role+' honors dialog');
   if(key==='collections'){await dialog('[data-create-collection]',role+' collection create');await dialog('[data-collection]',role+' collection manage');}
   if(key==='chat'){await dialog('#new-room',role+' chat dialog');}
  }
  await page.locator('#open-settings').click();await review(role+' settings');
  for(const tab of await page.locator('[data-settings-tab]').evaluateAll(nodes=>nodes.map(n=>n.dataset.settingsTab))){await page.locator(`[data-settings-tab="${tab}"]`).click();await review(role+' settings '+tab);}
  if(await page.locator('#open-accounts').count()){await page.locator('#open-accounts').click();await review(role+' accounts');await dialog('#create-person',role+' create account');await dialog('[data-edit-account]',role+' permissions');}
 }
 for(const theme of ['dark','light','ocean','forest','rose','amber','midnight','slate','notebook','lavender','brick','teal','mono','liquid-glass']){await page.evaluate(async theme=>{const {applyTheme}=await import('/src/personalization.js');applyTheme(theme);},theme);await review('theme '+theme);}
 const touchContext=await page.context().browser().newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
 page=await touchContext.newPage();await page.emulateMedia({reducedMotion:'reduce'});await page.route('**/preview-api/**',fixture);role='student';
 await open();await review('touch student today');await view('chat');await review('touch student chat');await dialog('#new-room','touch student chat dialog');
 await page.goto('http://127.0.0.1:4173/about/',{waitUntil:'domcontentloaded'});await review('touch about');
 await page.screenshot({path:'.taste-skill/mobile-layout-about.png'});
 await page.route('http://mobile704.test/**',async route=>{
  const url=new URL(route.request().url());if(url.pathname.startsWith('/preview-api/'))return fixture(route);
  const response=await page.request.fetch('http://127.0.0.1:4173'+url.pathname+url.search);await route.fulfill({response});
 });
 for(role of ['student','teacher','assistant']){await page.goto('http://mobile704.test/?app='+role+'&layout='+Date.now(),{waitUntil:'domcontentloaded'});await page.locator('.install-gate').waitFor();await review('touch '+role+' install gate');}
 }catch(error){errors.push(error.message);} await page.screenshot({path:'.taste-skill/mobile-layout-last.png'});
 await page.evaluate(({coverage,issues,errors})=>window.mobileLayoutResult={coverage,issues:[...new Set(issues)],errors:[...new Set(errors)]},{coverage,issues,errors});
 const result={checks:coverage.length,issues:[...new Set(issues)],errors:[...new Set(errors)]};if(issues.length||errors.length)throw Error(JSON.stringify(result));return JSON.stringify(result);
}
