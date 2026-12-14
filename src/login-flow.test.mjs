import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {prepareLogin,loginBlocked} from './login-preparation.js';
import {maintenanceDescription} from './operations-ui.js';

const source=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const loginSource=source.slice(source.indexOf('function renderLoginStatus('),source.indexOf('function renderLoginForm('));

test('actual login renderer waits for status and replaces non-admin login with a full-page maintenance screen',async()=>{
 for(const role of ['student','teacher','assistant','admin']){
  let resolveBanner,forms=0,preloads=0;
  const context={
   app:{innerHTML:''},document:{querySelector:()=>null},escapeHtml:value=>value,maintenanceDescription,
   activeRole:role,loginRenderSequence:1,state:{session:null},initialLoginPreparation:null,
   portals:{[role]:{title:role}},maintenanceMessage:'系統目前檢修中，請稍後再試',
   loginBlocked:(role,banner)=>role!=='admin'&&banner.maintenance.enabled,
   renderLoginForm:()=>{forms++;},render:()=>{},
   loadLoginPreparation:()=>prepareLogin(role,{
    loadBanner:()=>new Promise(resolve=>{resolveBanner=resolve;}),
    loadConfig:async()=>({recaptcha:{enabled:true}}),
    preloadCaptcha:()=>{preloads++;},
   }),
  };
  runInNewContext(loginSource+'\nrenderLogin();',context);
  assert.match(context.app.innerHTML,/正在確認系統狀態/);
  assert.equal(forms,0);
  assert.equal(preloads,0);
  resolveBanner({maintenance:{enabled:true}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(forms,role==='admin'?1:0);
  assert.equal(preloads,role==='admin'?1:0);
  if(role!=='admin'){
   assert.match(context.app.innerHTML,/offline-screen/);
   assert.match(context.app.innerHTML,/<h1 id="maintenance-title">目前系統檢修中<\/h1>/);
   assert.match(context.app.innerHTML,/請稍後再試，檢修結束後即可重新登入/);
   assert.match(context.app.innerHTML,/maintenance-icon/);
   assert.doesNotMatch(context.app.innerHTML,/<form|<iframe|login-captcha/);
  }
 }
});

test('maintenance retry follows the installation gate in an ordinary browser',async()=>{
 let retry,installGuide=0,forms=0;
 const button={isConnected:true,disabled:false,addEventListener:(_,handler)=>{retry=handler;}};
 const context={
  app:{innerHTML:''},document:{querySelector:()=>button,body:{classList:{toggle(){}},style:{removeProperty(){}}}},
  state:{session:null,banner:{maintenance:{enabled:true}}},activeRole:'student',
  loginRenderSequence:0,loginCaptcha:null,disposeSchool(){},applyTheme(){},syncPresence(){},
  isPwaWindow:()=>false,pwaContextReady:true,loginBlocked,
  renderInstallGuide:()=>{installGuide++;},renderPwaCheck:()=>{},
  escapeHtml:value=>value,maintenanceMessage:'系統目前檢修中，請稍後再試',maintenanceDescription,
  renderLoginForm:()=>{forms++;},
 };
 context.refreshBanner=async()=>{context.state.banner={maintenance:{enabled:false}};};
 const renderSource=source.slice(source.indexOf('function renderContent()'),source.indexOf('\nwindow.addEventListener("session-expired"'));
 runInNewContext(renderSource+'\n'+loginSource+'\nfunction render(){renderContent();}\nrenderLoginStatus(maintenanceMessage,"",true);',context);
 await retry({currentTarget:button});
 assert.equal(installGuide,1);
 assert.equal(forms,0);
});
