import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {mountSchoolShell,mountDeferredShell} from './school-shell.js';
test('switching features retains chrome and its listeners; another account receives new chrome',()=>{
 const {document}=parseHTML('<html><body><div id="app"></div></body></html>'),app=document.querySelector('#app');
 const chrome='<header class="topbar"><button>設定</button></header><nav class="school-nav"><button data-school-view="today">今天</button><button data-school-view="homework">作業簿</button></nav>';
 assert.equal(mountSchoolShell(app,{chrome,key:'account-a',view:'today'}),false);
 const header=app.querySelector('header'),nav=app.querySelector('nav');assert.ok(header);let clicks=0;header.querySelector('button').onclick=()=>clicks++;
 assert.equal(mountSchoolShell(app,{chrome,key:'account-a',view:'homework'}),true);
 assert.equal(app.querySelector('header'),header);assert.equal(app.querySelector('nav'),nav);
 assert.equal(nav.querySelector('[aria-current="page"]').dataset.schoolView,'homework');header.querySelector('button').click();assert.equal(clicks,1);
 assert.equal(mountSchoolShell(app,{chrome,key:'account-b',view:'today'}),false);assert.notEqual(app.querySelector('header'),header);
});
test('first-use loading remains inside the existing content area',()=>{
 const {document}=parseHTML('<html><body><div id="app"><header class="topbar">導覽</header><main><p>舊內容</p></main><nav class="school-nav">功能</nav></div></body></html>'),app=document.querySelector('#app'),header=app.querySelector('header'),main=app.querySelector('main');
 assert.equal(mountDeferredShell(app),true);assert.equal(app.querySelector('header'),header);assert.equal(app.querySelector('main'),main);
 assert.ok(main.querySelector('[data-view-load-error]'));assert.equal(main.dataset.videoEntrance,'stable');
});
