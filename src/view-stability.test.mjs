import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {videoEntrance} from './video-interactions.js';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('ordinary navigation keeps main content fully visible and suppresses nested entrance fades',async()=>{
 const {document}=parseHTML('<html><body><div id="app"><main><section class="editor-card">內容</section></main></div></body></html>');
 globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 const page=document.querySelector('main'),frames=[];
 page.animate=(keyframes)=>{frames.push(keyframes);return {finished:Promise.resolve(),cancel(){}};};
 await videoEntrance(page,{initial:false,key:'homework'});
 assert.equal(frames.length,0);
 assert.equal(page.dataset.videoEntrance,'stable');
 delete globalThis.matchMedia;
});
test('same-route refreshes also keep content stable and synchronize materials before entrance handling',()=>{
 const source=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 let view,phases=[];
 const ctx={activeRole:'admin',state:{session:{id:'a'},schoolView:'today',adminView:'dashboard'},previousViewKey:'',revealedSession:'a',entryMotion:null,
  renderContent(){view={dataset:{}};phases.push('content');},syncThemeEffects(){phases.push('material');},
  app:{querySelector:selector=>selector==='main'?view:{}},syncSidebarNavigation(){},
  videoEntrance(){phases.push('entrance');},
 };
 const implementation=source.slice(source.indexOf('function render() {'),source.indexOf('function renderContent()'));
 runInNewContext(implementation+';globalThis.run=render;',ctx);
 ctx.run();assert.deepEqual(phases,['content','material','entrance']);assert.equal(view.dataset.videoEntrance,'stable');
 phases=[];ctx.run();assert.deepEqual(phases,['content','material']);assert.equal(view.dataset.videoEntrance,'stable');
});
