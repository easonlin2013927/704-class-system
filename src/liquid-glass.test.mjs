import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createLiquidGlass} from './liquid-glass.js';
function fixture(){
 const {document,window}=parseHTML('<html><body><main><section class="topbar"><button>操作</button><label class="switch-row"><input type="checkbox"></label><input type="range" min="0" max="200" value="50"></section></main></body></html>');
 let sequence=0;const frames=new Map();
 window.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence;};window.cancelAnimationFrame=id=>frames.delete(id);
 window.matchMedia=()=>({matches:false});
 return {document,window,pending:()=>frames.size,flush(){const work=[...frames.values()];frames.clear();for(const fn of work)fn();}};
}
test('glass infrastructure and controls are removed when returning to the default style',()=>{
 const {document}=fixture(),engine=createLiquidGlass(document);
 assert.ok(document.querySelector('#liquid-refraction feDisplacementMap'));
 assert.equal(document.querySelectorAll('.ambient-wallpaper').length,1);
 assert.ok(document.querySelector('.topbar > .liquid-refraction-edge'));
 assert.ok(document.querySelector('button.liquid-btn'));
 assert.ok(document.querySelector('input.liquid-toggle'));
 assert.equal(document.querySelector('input[type="range"]').style.getPropertyValue('--range-progress'),'25%');
 engine.sync();assert.equal(document.querySelectorAll('.liquid-refraction-edge').length,1);
 engine.dispose();
 assert.equal(document.querySelectorAll('.liquid-glass,.ambient-wallpaper,#liquid-refraction,.liquid-refraction-edge,.liquid-toggle').length,0);
 assert.equal(document.querySelector('input[type="checkbox"]').checked,undefined);
});
test('newly rendered cards gain optics, while pointer work is coalesced and stops after disposal',()=>{
 const {document,window,flush}=fixture(),engine=createLiquidGlass(document);
 const card=document.createElement('section');card.className='topbar';document.querySelector('main').replaceChildren(card);engine.sync();
 assert.ok(card.querySelector('.liquid-refraction-edge'));
 card.getBoundingClientRect=()=>({left:10,top:20});
 const move=(x,y)=>{const event=new window.Event('pointermove',{bubbles:true});Object.assign(event,{clientX:x,clientY:y,pointerType:'mouse'});card.dispatchEvent(event);};
 move(40,50);move(60,90);flush();
 assert.equal(card.style.getPropertyValue('--x'),'50px');assert.equal(card.style.getPropertyValue('--y'),'70px');
 engine.dispose();move(100,100);flush();assert.equal(card.style.getPropertyValue('--x'),'');
});
test('segmented indicator follows the selected button and settles without an observer loop',async()=>{
 const {document,flush,pending}=fixture();
 const nav=document.createElement('div');nav.className='segmented-control';nav.innerHTML='<button aria-pressed="true">深色</button><button aria-pressed="false">亮色</button>';
 document.body.append(nav);const buttons=[...nav.querySelectorAll('button')];
 for(const [index,button] of buttons.entries()){button.getClientRects=()=>[{}];Object.assign(button,{offsetWidth:80,offsetHeight:40,offsetLeft:index*84+6,offsetTop:6});}
 const engine=createLiquidGlass(document),indicator=nav.querySelector('.nav-indicator');
 assert.equal(indicator.style.transform,'translate(6px,6px)');
 buttons[0].setAttribute('aria-pressed','false');buttons[1].setAttribute('aria-pressed','true');
 await Promise.resolve();await Promise.resolve();flush();assert.equal(indicator.style.transform,'translate(90px,6px)');
 assert.equal(indicator.style.width,'80px');engine.sync();assert.equal(nav.querySelectorAll('.nav-indicator').length,1);
 for(let i=0;i<4;i++){await Promise.resolve();flush();}
 assert.equal(pending(),0);engine.dispose();
});
test('reduced motion skips pointer tracking and controls retain checked values',()=>{
 const {document,window,flush}=fixture();window.matchMedia=()=>({matches:true});
 const checkbox=document.querySelector('input[type="checkbox"]');checkbox.checked=true;
 const engine=createLiquidGlass(document),card=document.querySelector('.topbar');
 const event=new window.Event('pointermove',{bubbles:true});Object.assign(event,{clientX:100,clientY:100,pointerType:'mouse'});card.dispatchEvent(event);flush();
 assert.equal(card.style.getPropertyValue('--x'),'');assert.equal(checkbox.checked,true);engine.dispose();assert.equal(checkbox.checked,true);
});
test('async chrome receives glass material before the next animation frame',async()=>{
 const {document}=fixture(),engine=createLiquidGlass(document),nav=document.createElement('nav');
 nav.className='school-nav';document.body.append(nav);
 await Promise.resolve();await Promise.resolve();
 assert.equal(nav.classList.contains('liquid-glass'),true);
 engine.dispose();
});
test('isolated settings categories retain a single glass selection indicator',()=>{
 const {document}=fixture(),nav=document.createElement('nav');nav.className='settings-categories';nav.innerHTML='<button aria-current="page">個人化</button><button>帳號管理</button>';
 nav.querySelector('button').getClientRects=()=>[{}];document.body.append(nav);
 const engine=createLiquidGlass(document);engine.sync();
 assert.equal(nav.classList.contains('liquid-glass'),true);assert.equal(nav.querySelectorAll('.nav-indicator').length,1);engine.dispose();
});
