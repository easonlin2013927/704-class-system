import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('verification preloading is shared and skips disabled verification',async()=>{
 const scripts=[],window={};
 const source=readFileSync(new URL('./login-captcha.js',import.meta.url),'utf8')
  .replace(/^import .*\r?\n/gm,'').replaceAll('export function ','function ');
 const api=runInNewContext(source+'\n({preloadLoginCaptcha})',{
  window,document:{createElement:()=>({remove(){}}),head:{append:script=>scripts.push(script)}},
  setTimeout,clearTimeout,motionEnter:()=>{},withLoginSpan:(_,action)=>action(),
 });
 await api.preloadLoginCaptcha({recaptcha:{enabled:false}});
 assert.equal(scripts.length,0);
 const config={recaptcha:{enabled:true,siteKey:'test-key'}};
 const first=api.preloadLoginCaptcha(config),second=api.preloadLoginCaptcha(config);
 assert.equal(first,second);
 assert.equal(scripts.length,1);
 window.grecaptcha={render(){}};
 const callback=new URL(scripts[0].src).searchParams.get('onload');
 window[callback]();
 assert.equal(await first,window.grecaptcha);
 await api.preloadLoginCaptcha(config);
 assert.equal(scripts.length,1);
});
