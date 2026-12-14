import test from 'node:test';
import assert from 'node:assert/strict';
import {maintenanceDescription,maintenanceNotice,taipeiTime} from './operations-ui.js';
test('planned maintenance notices show Taipei times and escape public reason text',()=>{
 const schedule={upcoming:true,startsAt:'2026-12-15T00:00:00Z',endsAt:'2026-12-15T01:00:00Z',reason:'更新 <img src=x onerror=alert(1)>'};
 const html=maintenanceNotice({maintenance:{schedule}});assert.match(html,/系統檢修預告/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img/);assert.match(taipeiTime(schedule.startsAt),/08:00/);
 assert.equal(maintenanceNotice({maintenance:{schedule:{...schedule,upcoming:false}}}),'');
});
test('active scheduled maintenance includes its reason and estimated end, while manual maintenance has no false end promise',()=>{
 const value=maintenanceDescription({maintenance:{schedule:{active:true,reason:'主機更新',endsAt:'2026-12-15T01:00:00Z'}}});assert.match(value,/主機更新/);assert.match(value,/預計恢復/);assert.match(value,/09:00/);
 assert.equal(maintenanceDescription({maintenance:{enabled:true,schedule:{active:false}}}),'檢修結束後即可重新登入。');
});
