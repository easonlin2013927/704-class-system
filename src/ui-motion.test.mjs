import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
test('disabling a form button because configuration is missing never starts a loading spinner',async()=>{
 class Element{constructor(){this.attrs=new Map();this.dataset={};this.style={minWidth:''};this.disabled=false;this.type='button';this.parentElement=null;}closest(selector){return selector==='form'?{querySelector:()=>null}:null;}matches(selector){return selector==='button';}hasAttribute(name){return name==='data-motion-ready'?'motionReady'in this.dataset:this.attrs.has(name);}getAttribute(name){return this.attrs.get(name)??null;}setAttribute(name,value){this.attrs.set(name,value);}removeAttribute(name){this.attrs.delete(name);}getBoundingClientRect(){return {width:100};}}
 const button=new Element();class Document{constructor(){this.handlers={};}querySelectorAll(selector){return selector==='button:not(:disabled)'?[button]:[];}addEventListener(name,fn){this.handlers[name]=fn;}removeEventListener(){}}
 const root=new Document();let observer;const source=(await readFile(new URL('./ui-motion.js',import.meta.url),'utf8')).replace(/export /g,'');
 const api=runInNewContext(source+'\n({initUIMotion,setMotionBusy});',{Element,Document,MutationObserver:class{constructor(callback){observer=callback;}observe(){}disconnect(){}},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),setTimeout,location:{hash:''}});api.initUIMotion(root);
 button.disabled=true;observer([{type:'attributes',attributeName:'disabled',target:button}]);assert.equal(button.hasAttribute('data-motion-busy'),false);
 button.disabled=false;root.handlers.click({target:{closest:()=>button}});button.disabled=true;observer([{type:'attributes',attributeName:'disabled',target:button}]);assert.equal(button.getAttribute('aria-busy'),'true');
 button.disabled=false;observer([{type:'attributes',attributeName:'disabled',target:button}]);assert.equal(button.hasAttribute('data-motion-busy'),false);
});
