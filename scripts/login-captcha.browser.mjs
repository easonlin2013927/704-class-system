async page=>{
 const checks=[],check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 let loggedIn=false,role='admin',enabled=true,rejectPassword=true,scriptFails=false,configFails=false,loginCalls=0,providerCalls=0,lastLogin,lastProvider;
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true}));
 const profile=()=>({id:'captcha-fixture',role,display_name:'驗證測試',theme:'dark'});
 await page.route('**/preview-api/**',async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api','');let body=[],status=200;
  if(path==='/public/auth-config')body={firebase:{enabled:true,bindingRequired:true,providers:['google','github','microsoft'],config:{}},recaptcha:{enabled,siteKey:'fixture-site-key'}};
  if(path==='/public/auth-config'&&configFails){status=503;body={message:'驗證設定暫時無法載入'};}
  if(path==='/public/banner')body={enabled:false,content:''};
  if(path==='/me'){status=loggedIn?200:401;body=loggedIn?profile():{message:'請登入'};}
  if(path==='/login'){loginCalls++;lastLogin=route.request().postDataJSON();status=rejectPassword?401:200;loggedIn=!rejectPassword;body=rejectPassword?{message:'帳號或密碼錯誤'}:{token:'fixture-session',profile:profile()};}
  if(path==='/auth/firebase'){providerCalls++;lastProvider=route.request().postDataJSON();loggedIn=true;body={token:'fixture-session',profile:profile()};}
  if(path==='/school/permissions')body={permissions:{}};
  if(path==='/school/preferences')body={favorites:[]};
  if(path==='/school/mailboxes')body=[{id:'verified',verified:true}];
  if(path==='/school/today')body={date:'2026-12-01T00:00:00Z',day:'2026-12-01',overview:{},announcements:[],homework:[],records:[],activities:[]};
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.route('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js',route=>route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export const initializeApp=()=>({});'}));
 await page.route('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js',route=>route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export const inMemoryPersistence={},browserPopupRedirectResolver={};export const initializeAuth=()=>({});export class GoogleAuthProvider{setCustomParameters(){}}export class GithubAuthProvider{}export class OAuthProvider{setCustomParameters(){}}export const signInWithPopup=async()=>{window.popupCalls=(window.popupCalls||0)+1;return {user:{getIdToken:async()=>"fixture-firebase"}}};export const signOut=async()=>{};'}));
 await page.route('https://www.google.com/recaptcha/api.js**',async route=>{
  if(scriptFails)return route.abort();
  const callback=new URL(route.request().url()).searchParams.get('onload');
  await route.fulfill({contentType:'text/javascript',body:`window.captchaWidgets=[];window.grecaptcha={render(host,options){const id=captchaWidgets.length,button=document.createElement('button');button.type='button';button.textContent='我不是機器人';button.dataset.testCaptcha='';button.onclick=()=>options.callback('fixture-captcha');host.append(button);captchaWidgets.push({host,options});return id;},reset(id){window.captchaResets=(window.captchaResets||0)+1;}};window[${JSON.stringify(callback)}]();`});
 });
 const open=async value=>{role=value;loggedIn=false;await page.goto('http://127.0.0.1:4173/?captcha-test='+Date.now()+'#/'+value+'/login');await page.locator('[data-test-captcha]').waitFor();await page.locator('#microsoft-login').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('#microsoft-login').disabled);};
 await page.setViewportSize({width:1440,height:960});
 for(const value of ['admin','teacher','student','assistant']){
  await open(value);check(await page.locator('#login-captcha').isVisible(),value+' has verification');
  check(await page.locator('#login-captcha').getAttribute('data-captcha-state')==='ready',value+' exposes ready state');
  check(await page.locator('#login-captcha').evaluate(n=>{const s=getComputedStyle(n);return s.borderTopWidth==='1px'&&s.borderRadius==='12px'&&s.backgroundColor==='rgb(11, 11, 12)';}),value+' uses dark fine-line shell');
  check(await page.locator('#login-captcha [data-captcha-heading]').textContent()==='登入驗證',value+' has concise shell heading');
  check(await page.evaluate(()=>captchaWidgets.at(-1).options.theme==='dark'),value+' keeps official dark widget');
  await page.locator('[name="account"]').fill('fixture');await page.locator('[name="password"]').fill('fixture-password');
  const before=loginCalls;await page.locator('#login-form [type="submit"]').click();await page.waitForTimeout(100);check(loginCalls===before,value+' blocks password request before verification');
  for(const provider of ['google','github','microsoft']){await page.locator('#'+provider+'-login').click();await page.waitForTimeout(40);}
  check(await page.evaluate(()=>!window.popupCalls),value+' blocks all provider popups before verification');
 }
 await page.locator('[data-test-captcha]').click();check(await page.locator('#login-captcha').getAttribute('data-captcha-state')==='verified','Only solved callback shows completed state');await page.locator('#login-form [type="submit"]').click();await page.waitForFunction(()=>window.captchaResets>0);check(lastLogin.captchaToken==='fixture-captcha'&&lastLogin.portal==='assistant','Assistant password request carries verification and portal');check(await page.locator('#login-captcha').getAttribute('data-captcha-state')==='ready','Failed login resets completed styling');
 const rejected=loginCalls;await page.locator('#login-form [type="submit"]').click();await page.waitForTimeout(100);check(loginCalls===rejected,'Failed password consumes checkbox and requires fresh verification');
 await page.locator('[data-test-captcha]').click();await page.evaluate(()=>captchaWidgets.at(-1).options['expired-callback']());check(await page.locator('#login-captcha').getAttribute('data-captcha-state')==='expired','Expired verification has distinct status');await page.locator('#google-login').click();check(providerCalls===0,'Expired verification cannot start provider login');
 await page.locator('[data-test-captcha]').click();await page.locator('#google-login').click();await page.locator('#school-page h1').waitFor();check(lastProvider.captchaToken==='fixture-captcha'&&lastProvider.provider==='google'&&lastProvider.portal==='assistant','Assistant Google exchange carries verification and portal');
 for(const provider of ['github','microsoft']){await open('admin');await page.locator('[data-test-captcha]').click();await page.locator('#'+provider+'-login').click();await page.locator('#school-page h1').waitFor();check(lastProvider.captchaToken==='fixture-captcha'&&lastProvider.provider===provider,provider+' exchange carries verification token');}
 await page.reload();await page.locator('#school-page h1').waitFor();check(await page.locator('#login-captcha').count()===0,'Remembered session does not require another challenge');
 await page.setViewportSize({width:320,height:800});await open('student');check(await page.evaluate(()=>captchaWidgets.at(-1).options.size==='compact'),'Narrow mobile uses official compact widget');check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile has no horizontal overflow');await page.screenshot({path:'.taste-skill/captcha-mobile.png'});
 await page.evaluate(()=>captchaWidgets.at(-1).options['error-callback']());check((await page.locator('#login-captcha').innerText()).includes('重試'),'Network error exposes retry');check(await page.locator('#login-captcha').getAttribute('data-captcha-state')==='error','Network error shows outlined error status');await page.locator('[data-captcha-retry]').click();
 scriptFails=true;await page.reload();await page.locator('[data-captcha-retry]').waitFor({state:'visible'});check((await page.locator('#login-captcha').innerText()).includes('無法'),'Blocked Google script shows recoverable error');scriptFails=false;await page.locator('[data-captcha-retry]').click();await page.locator('[data-test-captcha]').waitFor();check(true,'Retry reloads failed Google script');
 configFails=true;await page.reload();await page.locator('[data-captcha-retry]').waitFor({state:'visible'});await page.locator('[name="account"]').fill('preserved-account');configFails=false;await page.locator('[data-captcha-retry]').click();await page.locator('[data-test-captcha]').waitFor();await page.waitForFunction(()=>!document.querySelector('#microsoft-login').disabled&&!document.querySelector('#microsoft-login').hidden);check(await page.locator('[name="account"]').inputValue()==='preserved-account','Config retry refetches settings, restores providers and preserves entered account');
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:960});await open('admin');check(await page.locator('[data-captcha-widget]').evaluate(n=>{const box=n.getBoundingClientRect(),shell=n.parentElement.getBoundingClientRect();return box.left-shell.left>=12&&shell.right-box.right>=12;}),width+' keeps inner spacing');check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' has no horizontal overflow');await page.screenshot({path:'.taste-skill/captcha-shell-'+width+'.png'});}
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>captchaWidgets.at(-1).options.callback('fixture-captcha'));check(await page.locator('[data-captcha-status]').evaluate(n=>n.getAnimations().length===0),'Reduced motion disables status entrance');check(await page.locator('.captcha-state-check').evaluate(n=>getComputedStyle(n).animationName==='none'),'Reduced motion disables check drawing');await page.emulateMedia({reducedMotion:'no-preference'});
 enabled=false;loggedIn=false;await page.reload();await page.locator('#login-form').waitFor();await page.waitForTimeout(100);check(await page.locator('#login-captcha').isHidden(),'Unconfigured service keeps existing login available');
 rejectPassword=false;await page.locator('[name="account"]').fill('fixture');await page.locator('[name="password"]').fill('fixture-password');await page.locator('#login-form [type="submit"]').click();await page.locator('#school-page h1').waitFor();check(!lastLogin.captchaToken,'Disabled service needs no token');
 return {passed:checks.length};
}
