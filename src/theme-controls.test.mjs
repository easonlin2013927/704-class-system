import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {mountThemeChoices} from './theme-controls.js';
test('one glass card controls both saved modes without submitting or discarding profile edits',()=>{
 const {document}=parseHTML('<form><input name="nickname" value="草稿"><button type="button" data-theme-choice="dark"></button><button type="button" data-theme-choice="liquid-glass"></button><section data-glass-modes><button type="button" data-glass-mode="dark"></button><button type="button" data-glass-mode="light"></button></section></form>');
 const changes=[];mountThemeChoices(document,{initial:'liquid-glass-light',onChange:value=>changes.push(value)});
 const glass=document.querySelector('[data-theme-choice="liquid-glass"]'),light=document.querySelector('[data-glass-mode="light"]');
 assert.equal(glass.getAttribute('aria-pressed'),'true');assert.equal(light.getAttribute('aria-pressed'),'true');
 document.querySelector('[data-glass-mode="dark"]').click();assert.deepEqual(changes,['liquid-glass']);
 document.querySelector('[data-theme-choice="dark"]').click();assert.equal(document.querySelector('[data-glass-modes]').hidden,true);
 glass.click();light.click();assert.deepEqual(changes,['liquid-glass','dark','liquid-glass','liquid-glass-light']);
 assert.equal(document.querySelector('input').value,'草稿');assert.equal(document.querySelectorAll('[data-theme-choice][aria-pressed="true"]').length,1);
});
