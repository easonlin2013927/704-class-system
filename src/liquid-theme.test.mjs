import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyTheme} from './personalization.js';

test('glass modes preserve the default and restore ordinary styles without leaking glass attributes',()=>{
 globalThis.document={documentElement:{dataset:{}},body:null};
 applyTheme('liquid-glass');
 assert.equal(document.documentElement.dataset.style,'liquid-glass');
 assert.equal(document.documentElement.dataset.theme,'dark');
 applyTheme('liquid-glass-light');
 assert.equal(document.documentElement.dataset.theme,'light');
 applyTheme('forest');
 assert.equal(document.documentElement.dataset.theme,'forest');
 assert.equal(document.documentElement.dataset.style,undefined);
 applyTheme('invalid');
 assert.equal(document.documentElement.dataset.theme,'dark');
 delete globalThis.document;
});
