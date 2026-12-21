import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const implementation=source.slice(source.indexOf('function renderDeferredView('),source.indexOf("import {openDialog"));
test('finishing a deferred view never redraws a newer page or another account',async()=>{
 let renders=0,errors=0,resolve,reject;
 const ctx={loginRenderSequence:1,state:{session:{id:'a'}},app:{innerHTML:'',querySelector(){errors++;return null;}},render:()=>renders++,mountDeferredShell:()=>false};
 runInNewContext(implementation+';globalThis.run=renderDeferredView;',ctx);
 ctx.run(()=>new Promise(r=>resolve=r));ctx.loginRenderSequence++;resolve();await new Promise(r=>setTimeout(r,0));assert.equal(renders,0);
 ctx.run(()=>new Promise((_,r)=>reject=r));ctx.state.session={id:'b'};reject(Error('stale'));await new Promise(r=>setTimeout(r,0));assert.equal(errors,0);
 ctx.run(()=>Promise.resolve());await new Promise(r=>setTimeout(r,0));assert.equal(renders,1);
});
test('actual routing defers only the requested resources and preserves forced account setup',()=>{
 let settingsReady=false,homeReady=false,rendered;
 const ctx={
  loginRenderSequence:0,loginCaptcha:null,disposeSchool(){},applyTheme(){},syncPresence(){},
  document:{body:{classList:{toggle(){}},style:{removeProperty(){}}}},
  state:{session:{id:'student',role:'student',permissions:{}},banner:{},schoolView:'today',adminView:'accounts',sessionRestore:'ready',editingId:null,selectedId:null},
  activeRole:'student',loginBlocked:()=>false,isPwaWindow:()=>true,pwaSessionStarted:true,
  settingsResource:{ready:()=>settingsReady},homeResource:{ready:()=>homeReady},homeResourceKey:()=> 'student',
  loadSettingsFeatures(){},loadHomeData(){},renderDeferredView:load=>rendered=load===ctx.loadSettingsFeatures?'settings-loading':'home-loading',
  renderSchool:()=>rendered='today',renderStudentAccount:()=>rendered='required-email',renderSettings:()=>rendered='settings',renderDashboard:()=>rendered='home',
 };
 const route=source.slice(source.indexOf('function renderContent()'),source.indexOf('\nwindow.addEventListener("session-expired"'));
 runInNewContext(route+';globalThis.run=renderContent;',ctx);
 ctx.run();assert.equal(rendered,'today','stale admin route must not download admin tools for students');
 ctx.state.session.must_add_email=true;ctx.run();assert.equal(rendered,'settings-loading');
 settingsReady=true;ctx.run();assert.equal(rendered,'required-email');
 ctx.state.session.must_add_email=false;ctx.state.settingsOpen=false;ctx.state.schoolView='home';ctx.run();assert.equal(rendered,'home-loading');
 homeReady=true;ctx.run();assert.equal(rendered,'home');
});
