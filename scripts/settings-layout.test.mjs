import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
const source=readFileSync('src/main.js','utf8');
const implementation=source.slice(source.indexOf('function settingsTabs()'),source.indexOf('function bindSettingsTabs()'));
function markup(role,permissions={}){
 const context={state:{settingsTab:'personal',session:{role,permissions}}};
 runInNewContext(implementation+';globalThis.markup=settingsTabs();',context);return context.markup;
}
function* rules(list){for(const rule of list){if(rule.selectorText&&rule.style)yield rule;if(rule.cssRules)yield* rules(rule.cssRules);}}
test('settings categories keep role visibility and cannot match legacy positioned tabs',()=>{
 for(const [role,permissions,count] of [['admin',{site_settings:true},4],['teacher',{},4],['assistant',{},3],['student',{},3]]){
  const {document}=parseHTML('<html><body>'+markup(role,permissions)+'</body></html>'),nav=document.querySelector('nav');
  assert.equal(nav.getAttribute('aria-label'),'設定分類');assert.equal(nav.querySelectorAll('button').length,count);
  assert.equal(nav.classList.contains('settings-tabs'),false);
  assert.equal(nav.querySelector('[aria-current="page"]').dataset.settingsTab,'personal');
 }
});
test('the complete built stylesheet anchors settings navigation in normal flow in both glass modes',()=>{
 const version=JSON.parse(readFileSync('package.json','utf8')).version,css=readFileSync(`dist/assets/app-${version}.css`,'utf8');
 for(const theme of ['dark','light']){
  const {document}=parseHTML(`<html data-theme="${theme}" data-style="liquid-glass"><head><style></style></head><body><div id="app"><main class="settings-shell">${markup('admin',{site_settings:true})}<div class="editor-heading"><h1>個人化</h1></div></main></div></body></html>`);
  document.querySelector('style').textContent=css;
  const nav=document.querySelector('nav');nav.classList.add('floating-nav','liquid-glass');
  const matched=[...rules(document.querySelector('style').sheet.cssRules)].filter(rule=>{try{return nav.matches(rule.selectorText);}catch{return false;}});
  const important=property=>matched.filter(rule=>rule.style.getPropertyPriority(property)==='important').map(rule=>rule.style.getPropertyValue(property).trim());
  assert.deepEqual(important('position'),['relative'],theme+' must reserve space in normal flow');
  assert.ok(important('top').length>0,theme+' must explicitly reset the physical top offset');
  assert.ok(important('top').every(value=>Number.parseFloat(value)===0),theme+' cannot retain a sticky offset');
  assert.deepEqual(important('transform'),['none'],theme+' must not translate over its heading');
  const heading=document.querySelector('.editor-heading');
  const headingPositions=[...rules(document.querySelector('style').sheet.cssRules)].filter(rule=>{try{return heading.matches(rule.selectorText)&&rule.style.getPropertyPriority('position')==='important';}catch{return false;}}).map(rule=>rule.style.getPropertyValue('position'));
  assert.deepEqual(headingPositions,['static'],theme+' heading must remain in normal flow');
 }
});
