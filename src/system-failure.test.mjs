import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {initSystemFailureGuard} from './system-failure.js';
import {systemError,errorCard,errorPageStyle} from './system-errors.js';
function fixture(){
 const children=[],classes=new Set();
 class Node{
  controls=new Map();listeners=new Map();innerHTML='';isConnected=true;
  setAttribute(){};
  addEventListener(name,handler){this.listeners.set(name,handler);}
  append(node){this.appended=node;}
  focus(){this.focused=true;}
  contains(node){return [...this.controls.values()].includes(node);}
  querySelector(selector){if(!this.controls.has(selector))this.controls.set(selector,new Node());return this.controls.get(selector);}
  remove(){this.isConnected=false;children.splice(children.indexOf(this),1);}
 }
 const app={inert:false,innerHTML:'<form>unsaved announcement</form>',setAttribute(){}},focus=new Node();
 const document={createElement:()=>new Node(),head:{append(){}},body:{append:node=>children.push(node),classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)}},querySelector:()=>app,activeElement:focus,addEventListener(){}};
 globalThis.document=document;globalThis.window=new EventTarget();
 let reloads=0;globalThis.location={reload:()=>reloads++};
 return {app,children,focus,get reloads(){return reloads;}};
}
test('failure overlay preserves unsaved content; retry probes once and restores access without replaying a mutation',async()=>{
 const ui=fixture();let probes=0,restored=0,resolve;
 window.addEventListener('system-restored',()=>restored++);
 const guard=initSystemFailureGuard({version:'test',probe:()=>{probes++;return new Promise(r=>resolve=r);}});
 guard.show(systemError('SYS-HOST-001',{requestId:'safe-reference'}));
 const screen=ui.children[0],markup=screen.innerHTML;
 assert.equal(ui.app.inert,true);assert.match(markup,/safe-reference/);
 guard.show(systemError('SYS-HOST-002'));
 assert.equal(screen.innerHTML,markup,'Background errors must not replace the screenshot reference');
 const retry=screen.querySelector('#system-error-retry').listeners.get('click');
 const pending=retry();await retry();assert.equal(probes,1);
 assert.equal(ui.app.innerHTML,'<form>unsaved announcement</form>');
 resolve();await pending;
 assert.equal(ui.children.length,0);assert.equal(ui.app.inert,false);assert.equal(restored,1);assert.equal(ui.focus.focused,true);
});
test('failed retry keeps a coded screen; runtime faults use explicit reload instead of a health probe',async()=>{
 const ui=fixture();
 const guard=initSystemFailureGuard({probe:async()=>{throw systemError('SYS-HOST-003');}});
 guard.show(systemError('SYS-NET-002'));
 await ui.children[0].querySelector('#system-error-retry').listeners.get('click')();
 assert.match(ui.children[0].innerHTML,/SYS-HOST-003/);assert.equal(ui.app.inert,true);
 guard.show(systemError('SYS-WEB-001'));
 assert.match(ui.children[0].innerHTML,/SYS-WEB-001/,'A runtime failure must require reload even after a network failure');
 await ui.children[0].querySelector('#system-error-retry').listeners.get('click')();
 assert.equal(ui.reloads,1);
});

test('a single feature failure with a healthy API never hides the application',async()=>{
 const ui=fixture();let probes=0;
 const guard=initSystemFailureGuard({probe:async()=>{probes++;},pause:async()=>{}});
 await guard.observe(systemError('SYS-API-001'));
 assert.equal(probes,1);assert.equal(ui.children.length,0);assert.equal(ui.app.inert,false);
});

test('transient failures recover on confirmation; concurrent failures share a check; a successful request invalidates stale outage evidence',async()=>{
 const ui=fixture();let probes=0,release;
 const guard=initSystemFailureGuard({probe:async()=>{probes++;if(probes===1)throw Error('temporary');},pause:()=>new Promise(resolve=>release=resolve)});
 const first=guard.observe(systemError('SYS-NET-005'));await Promise.resolve();
 assert.equal(guard.observe(systemError('SYS-HOST-001')),first);
 release();await first;assert.equal(probes,2);assert.equal(ui.children.length,0);
 let finish;
 const stale=initSystemFailureGuard({probe:()=>new Promise((_,reject)=>finish=reject),pause:async()=>{}});
 const pending=stale.observe(systemError('SYS-NET-002'));window.dispatchEvent(new Event('system-reachable'));finish(Error('late failure'));await pending;
 assert.equal(ui.children.length,0);assert.equal(ui.app.inert,false);
});

test('a persistent outage needs two failed confirmations, preserves unsaved input and automatically releases the screen on real success',async()=>{
 const ui=fixture();let probes=0;
 const guard=initSystemFailureGuard({probe:async()=>{probes++;throw Error('down');},pause:async()=>{}});
 await guard.observe(systemError('SYS-HOST-001'));assert.equal(probes,2);assert.equal(ui.app.inert,true);assert.equal(ui.children.length,1);
 assert.equal(ui.app.innerHTML,'<form>unsaved announcement</form>');
 window.dispatchEvent(new Event('system-reachable'));assert.equal(ui.app.inert,false);assert.equal(ui.children.length,0);
 document.visibilityState='hidden';await guard.observe(systemError('SYS-NET-005'));assert.equal(ui.children.length,0);assert.equal(probes,2);
});

test('recoverable errors after startup show a dismissible notice instead of locking the working application',async()=>{
 const ui=fixture(),guard=initSystemFailureGuard();
 await guard.observe(Object.assign(systemError('SYS-WEB-006'),{localOnly:true}));
 assert.equal(ui.app.inert,false);assert.equal(ui.children[0].className,'system-warning-notice');
 assert.match(ui.children[0].querySelector('[data-warning-help]').href,/\/wiki\/SYS-WEB-006$/);
 const warning=ui.children[0];warning.querySelector('[data-warning-details]').listeners.get('click')();assert.equal(ui.app.inert,true);
 const dialog=ui.children[1];assert.match(dialog.innerHTML,/SYS-WEB-006/);dialog.querySelector('.maintenance-card').appended.listeners.get('click')();assert.equal(ui.app.inert,false);
 warning.querySelector('[data-warning-close]').listeners.get('click')();assert.equal(ui.children.length,0);
});
test('boot guard covers first-party asset/runtime faults while leaving provider widget failures and cancellation alone',()=>{
 const handlers={},codes=[],recoverable=[];
 const source=readFileSync(new URL('./boot-guard.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
 const context={window:{__704SystemReady:true,addEventListener:(name,handler)=>handlers[name]=handler,dispatchEvent:event=>{codes.push(event.detail.supportCode);recoverable.push(event.detail.localOnly);}},document:{body:{},baseURI:'https://school.example/'},location:{origin:'https://school.example'},URL,CustomEvent:class{constructor(type,{detail}){this.detail=detail;}},systemError};
 runInNewContext(source,context);
 handlers.error({target:{tagName:'SCRIPT',src:'https://www.google.com/recaptcha/api.js'}});
 handlers.unhandledrejection({reason:{name:'AbortError'}});
 assert.deepEqual(codes,[]);
 handlers.error({target:{tagName:'SCRIPT',src:'https://school.example/assets/app.js'}});
 handlers.error({error:Error('secret'),filename:'https://school.example/assets/app.js'});
 handlers.unhandledrejection({reason:Error('secret')});
 assert.deepEqual(codes,['SYS-WEB-004','SYS-WEB-007','SYS-WEB-006']);
 assert.deepEqual(recoverable,[true,true,true]);
});

test('essential asset failures before the first rendered screen still show the complete startup fallback',()=>{
 const ui=fixture(),handlers={};document.baseURI='https://school.example/';document.getElementById=()=>null;
 const source=readFileSync(new URL('./boot-guard.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
 const context={window:{addEventListener:(name,handler)=>handlers[name]=handler},document,location:{origin:'https://school.example',reload(){}},URL,systemError,errorCard,errorPageStyle,bindErrorReport(){}};
 runInNewContext(source,context);
 handlers.error({target:{tagName:'SCRIPT',src:'https://school.example/assets/app.js'}});
 assert.equal(ui.children.length,1);assert.match(ui.children[0].innerHTML,/SYS-WEB-004/);
});
