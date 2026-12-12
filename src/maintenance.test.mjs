import test from 'node:test';
import assert from 'node:assert/strict';
import {applyLoginMaintenance,maintenanceMessage} from './maintenance.js';

test('all non-admin login screens show maintenance and disable the complete login group',()=>{
  for(const role of ['student','teacher','assistant','admin']){
    const notice={hidden:true,textContent:''},controls={disabled:false};
    const root={querySelector:selector=>selector==='#login-maintenance'?notice:controls};
    applyLoginMaintenance(root,role,true);
    assert.equal(controls.disabled,role!=='admin');
    assert.equal(notice.hidden,role==='admin');
    assert.equal(notice.textContent,maintenanceMessage);
    applyLoginMaintenance(root,role,false);
    assert.equal(controls.disabled,false);
    assert.equal(notice.hidden,true);
  }
});
