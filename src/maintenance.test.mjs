import test from 'node:test';
import assert from 'node:assert/strict';
import {loginBlocked} from './login-preparation.js';

test('maintenance gates all non-admin portals and reopens after it is disabled',()=>{
  for(const role of ['student','teacher','assistant','admin']){
    assert.equal(loginBlocked(role,{maintenance:{enabled:true}}),role!=='admin');
    assert.equal(loginBlocked(role,{maintenance:{enabled:false}}),false);
    assert.equal(loginBlocked(role,{}),false);
  }
});
