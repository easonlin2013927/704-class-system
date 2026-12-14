import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {bindErrorReport} from './error-report-client.js';
import {errorDocument} from './system-errors.js';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {ERROR_REPORT_SCRIPT} from './generated-error-report-script.js';
const issueUrl='https://github.com/easonlin2013927/704-class-system/issues/123';
test('standalone report script matches the canonical handler before bundling',()=>{
 assert.equal(ERROR_REPORT_SCRIPT,bindErrorReport.toString().replace(/\r\n/g,'\n'));
});
function fixture(fetchImpl){
 const button={dataset:{errorCode:'SYS-HOST-012',errorTime:new Date().toISOString(),appVersion:'0.50.0',requestId:crypto.randomUUID()},addEventListener(){}};
 const status={textContent:'',links:[],append(link){this.links.push(link);}};
 const root={querySelector:selector=>selector==='.error-report-button'?button:status,ownerDocument:{createElement:()=>({})}};
 const context={crypto,navigator:{onLine:true},location:{pathname:'/704-class-system/student/',hash:'#/private?token=secret'}};
 return {button,status,root,context,handler:bindErrorReport(root,{fetchImpl,context})};
}
test('one click submits safe diagnostics and displays the created issue; concurrent clicks and later clicks do not duplicate it',async()=>{
 let calls=0,resolve;const ui=fixture(async(_url,options)=>{calls++;assert.equal(options.credentials,'omit');assert.equal(options.method,'POST');const data=JSON.parse(options.body);assert.equal(data.portal,'student');assert.doesNotMatch(options.body,/private|secret/);return new Promise(r=>resolve=r);});
 const pending=ui.handler.submit();await ui.handler.submit();assert.equal(calls,1);assert.equal(ui.button.disabled,true);
 resolve(Response.json({issueUrl,number:123}));await pending;
 assert.equal(ui.button.textContent,'已回報');assert.equal(ui.status.links[0].href,issueUrl);await ui.handler.submit();assert.equal(calls,1);
});
test('lost responses reuse the same report identity; missing permissions and pending creation do not claim success',async()=>{
 const ids=[];let count=0;const ui=fixture(async(_url,options)=>{ids.push(JSON.parse(options.body).reportId);count++;if(count===1)throw Error('network');if(count===2)return Response.json({supportCode:'SYS-RPT-001'},{status:503});if(count===3)return Response.json({pending:true},{status:202});return Response.json({issueUrl,number:123,reused:true});});
 await ui.handler.submit();assert.match(ui.status.textContent,/SYS-RPT-005/);
 await ui.handler.submit();assert.match(ui.status.textContent,/SYS-RPT-001/);
 await ui.handler.submit();assert.match(ui.status.textContent,/SYS-RPT-008/);assert.equal(ui.button.disabled,false);
 await ui.handler.submit();assert.match(ui.status.textContent,/無須重複建立/);assert.equal(new Set(ids).size,1);
});
test('offline reporting makes no network request and rejects untrusted result links',async()=>{
 let calls=0;const ui=fixture(async()=>{calls++;return Response.json({issueUrl:'https://evil.example/',number:123});});
 ui.context.navigator.onLine=false;await ui.handler.submit();assert.equal(calls,0);assert.match(ui.status.textContent,/SYS-RPT-005/);
 ui.context.navigator.onLine=true;await ui.handler.submit();assert.equal(ui.status.links.length,0);assert.equal(ui.button.disabled,false);
});
test('the standalone Worker and fallback page reporting script works without importing the application',async()=>{
 let submit,payload;const button={dataset:{errorCode:'SYS-HOST-012',errorTime:new Date().toISOString(),appVersion:'0.50.0'},addEventListener:(_name,handler)=>submit=handler};
 const status={textContent:'',append(){}},time={textContent:''},retry={};
 const doc={querySelector:selector=>selector==='time'?time:selector==='.error-report-button'?button:status,getElementById:()=>retry,createElement:()=>({})};
 const compiled=await build({stdin:{contents:"import {errorDocument} from './src/system-errors.js';globalThis.renderDocument=errorDocument;",resolveDir:fileURLToPath(new URL('../',import.meta.url)),loader:'js'},bundle:true,format:'iife',keepNames:true,minify:true,write:false,target:'es2022'});
 const compiledScope={};runInNewContext(compiled.outputFiles[0].text,compiledScope);
 const html=compiledScope.renderDocument('SYS-HOST-012'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 runInNewContext(script,{document:doc,location:{pathname:'/health'},navigator:{onLine:true},crypto,AbortController,setTimeout,clearTimeout,fetch:async(_url,options)=>{payload=JSON.parse(options.body);return Response.json({issueUrl,number:123});}});
 await submit();assert.equal(payload.errorCode,'SYS-HOST-012');assert.equal(payload.portal,'unknown');assert.equal(button.textContent,'已回報');
});
