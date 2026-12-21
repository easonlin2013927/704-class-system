import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {initUIMotion} from './ui-motion.js';
test('stable views skip card fades but still decorate asynchronously loaded password and submit controls',async()=>{
 const {document,window}=parseHTML('<html><body><main data-video-entrance="stable"></main></body></html>');
 // LinkeDOM reports the observed body as target for subtree records. Deliver
 // the browser contract's actual parent target while keeping real DOM changes.
 let notify;
 const values={document,Element:window.Element,Document:window.Document,MutationObserver:class{constructor(callback){notify=callback;}observe(){}disconnect(){}},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),location:{hash:''}};
 const saved=new Map(Object.keys(values).map(key=>[key,globalThis[key]]));Object.assign(globalThis,values);
 let cleanup;const frames=[];
 try{
  cleanup=initUIMotion(document.body);const form=document.createElement('form');form.className='editor-card';form.animate=keyframes=>{frames.push(keyframes);return {cancel(){},finished:Promise.resolve()};};
  form.innerHTML='<label>密碼<input type="password"></label><button type="submit">儲存</button>';document.querySelector('main').append(form);
  notify([{type:'childList',target:document.querySelector('main'),addedNodes:[form],removedNodes:[]}]);
  assert.ok(form.querySelector('.password-field .password-visibility'));
  assert.ok(form.querySelector('[type="submit"]').hasAttribute('data-motion-ready'));
  assert.equal(frames.length,0);
 }finally{cleanup?.();for(const [key,value] of saved){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});
