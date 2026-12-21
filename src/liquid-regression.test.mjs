import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createLiquidGlass} from './liquid-glass.js';
test('refractive material paints before navigation labels and never decorates content or preview cards',()=>{
 const {document,window}=parseHTML('<html><body><header class="topbar"><strong>704班級系統</strong><button>設定</button></header><section class="editor-card"><h2>全站桌布</h2><button class="theme-card"><span>預覽</span></button></section></body></html>');
 window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};window.matchMedia=()=>({matches:false});
 const engine=createLiquidGlass(document),header=document.querySelector('header');
 assert.equal(header.firstElementChild.className,'liquid-refraction-edge');
 assert.equal(document.querySelector('.editor-card .liquid-refraction-edge'),null);
 assert.equal(document.querySelector('.theme-card').classList.contains('liquid-btn'),false);
 assert.equal(document.querySelector('.editor-card h2').textContent,'全站桌布');engine.dispose();
});
