import test from 'node:test';
import assert from 'node:assert/strict';
import {maintenanceDescription,maintenanceNotice,taipeiTime,mountOperations,boundedUIRequest} from './operations-ui.js';
test('planned maintenance notices show Taipei times and escape public reason text',()=>{
 const schedule={upcoming:true,startsAt:'2026-12-15T00:00:00Z',endsAt:'2026-12-15T01:00:00Z',reason:'更新 <img src=x onerror=alert(1)>'};
 const html=maintenanceNotice({maintenance:{schedule}});assert.match(html,/系統檢修預告/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img/);assert.match(taipeiTime(schedule.startsAt),/08:00/);
 assert.equal(maintenanceNotice({maintenance:{schedule:{...schedule,upcoming:false}}}),'');
});
function fixture(){
 class Node{constructor(){this.style={minWidth:''};this.attributes=new Map();this.innerHTML='';this.disabled=false;}getAttribute(key){return this.attributes.get(key)??null;}setAttribute(key,value){this.attributes.set(key,value);}removeAttribute(key){this.attributes.delete(key);}hasAttribute(key){return this.attributes.has(key);}getBoundingClientRect(){return {width:120};}insertAdjacentHTML(_position,html){this.innerHTML+=html;}}
 const fields=Object.fromEntries(['monitorEnabled','backupEnabled','scheduleEnabled','startsAt','endsAt','reason'].map(name=>[name,new Node()]));const nodes=Object.fromEntries(['status','form','summary','notice','refresh','retry','save'].map(name=>[name,new Node()]));nodes.form.querySelector=selector=>selector.startsWith('[name=')?fields[selector.match(/"([^"]+)"/)[1]]:nodes.save;
 const host={isConnected:true,querySelector:selector=>nodes[({'[data-ops-status]':'status','[data-ops-form]':'form','[data-ops-summary]':'summary','[data-ops-notice]':'notice','[data-ops-refresh]':'refresh','[data-ops-retry]':'retry'})[selector]]};
 const value={config:{monitorEnabled:true,backupEnabled:false,schedule:{enabled:false,active:false,upcoming:false}},state:{},mailConfigured:false,maintenanceNotice:{available:true,mailConfigured:false,externalEnabled:true,manualEnabled:true}};return {host,nodes,value};
}
test('unconfigured mail disables the notice button without a spinner; actual queue requests clear busy state on success and failure',async()=>{
 const {host,nodes,value}=fixture();let send,fail;
 const cloud={operationsSettings:async()=>value,operationsAction:action=>{assert.equal(action,'maintenance-notice');return new Promise((resolve,reject)=>{send=resolve;fail=reject;});}};
 await mountOperations(host,cloud);assert.equal(nodes.notice.disabled,true);assert.equal(nodes.notice.hasAttribute('data-motion-busy'),false);
 value.maintenanceNotice.mailConfigured=true;await mountOperations(host,cloud);assert.equal(nodes.notice.disabled,false);
 const pending=nodes.notice.onclick({currentTarget:nodes.notice});assert.equal(nodes.notice.getAttribute('aria-busy'),'true');send({accounts:2,mailboxes:3,reused:false});await pending;
 assert.equal(nodes.notice.disabled,false);assert.equal(nodes.notice.hasAttribute('data-motion-busy'),false);assert.match(nodes.status.textContent,/加入郵件佇列/);assert.doesNotMatch(nodes.status.textContent,/已寄達/);
 const rejected=nodes.notice.onclick({currentTarget:nodes.notice});fail(Error('無法建立通知'));await rejected;assert.equal(nodes.notice.hasAttribute('data-motion-busy'),false);assert.equal(nodes.status.textContent,'無法建立通知');
});
test('operation deadlines reject hung requests and abort their fetch signal',async()=>{
 let signal;await assert.rejects(boundedUIRequest(value=>{signal=value;return new Promise(()=>{});},5),/操作逾時/);assert.equal(signal.aborted,true);
});
test('active scheduled maintenance includes its reason and estimated end, while manual maintenance has no false end promise',()=>{
 const value=maintenanceDescription({maintenance:{schedule:{active:true,reason:'主機更新',endsAt:'2026-12-15T01:00:00Z'}}});assert.match(value,/主機更新/);assert.match(value,/預計恢復/);assert.match(value,/09:00/);
 assert.equal(maintenanceDescription({maintenance:{enabled:true,schedule:{active:false}}}),'檢修結束後即可重新登入。');
});
