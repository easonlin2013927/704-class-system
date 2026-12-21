import test from 'node:test';
import assert from 'node:assert/strict';
import {eagerAssets} from './startup-assets.mjs';
test('preloads only transitive eager dependencies and excludes optional features and external services',()=>{
 const outputs={'dist/assets/app.js':{imports:[{path:'dist/assets/common.js',kind:'import-statement'},{path:'dist/assets/settings.js',kind:'dynamic-import'},{path:'https://external/sdk.js',external:true}]},'dist/assets/common.js':{imports:[{path:'dist/assets/base.js',kind:'import-statement'}]},'dist/assets/base.js':{imports:[{path:'dist/assets/common.js',kind:'import-statement'}]}};
 assert.deepEqual(eagerAssets(outputs,'dist/assets/app.js'),['dist/assets/app.js','dist/assets/common.js','dist/assets/base.js']);
});
