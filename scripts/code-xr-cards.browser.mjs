async page=>{
 const errors=[];let passed=0;
 const check=(ok,label)=>{if(ok)passed++;else errors.push(label);};
 await page.route('**/__xr-cards',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main data-video-scope="account-a:today"></main>'}));
 await page.goto('http://127.0.0.1:4173/__xr-cards');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(async()=>{
  const {initUIMotion}=await import('/src/ui-motion.js');
  window.xrCardCalls=[];
  const original=Element.prototype.animate;
  Element.prototype.animate=function(frames,options){if(this.matches('.editor-card,.summary-tile')&&options.duration===180)window.xrCardCalls.push({heading:this.querySelector('h2,small')?.textContent,delay:options.delay});return original.call(this,frames,options);};
  window.xrStop=initUIMotion(document.querySelector('main'));
  window.xrAdd=(title,attributes='')=>{const card=document.createElement('section');card.className='editor-card';card.innerHTML=`<h2>${title}</h2><p>資料</p>`;if(attributes)card.setAttribute(attributes,'');document.querySelector('main').append(card);return card;};
 });
 const delays=await page.evaluate(async()=>{
  await new Promise(resolve=>setTimeout(()=>{for(const title of ['公告','作業','活動'])xrAdd(title);resolve();},0));
  return xrCardCalls.map(call=>call.delay);
 });
 check(JSON.stringify(delays)==='[0,22,44]','非同步同批三張卡片必須依序進場');
 await page.evaluate(()=>{document.querySelector('main').replaceChildren();xrCardCalls.length=0;for(const title of ['公告','作業','活動'])xrAdd(title);});
 check(await page.evaluate(()=>xrCardCalls.length)===0,'相同 scope 與 heading 重建不得重播');
 await page.evaluate(()=>{document.querySelector('main').dataset.videoScope='account-a:records';document.querySelector('main').replaceChildren();xrCardCalls.length=0;xrAdd('公告');});
 check(await page.evaluate(()=>xrCardCalls.length)===1,'切換畫面必須進場');
 await page.evaluate(()=>{document.querySelector('main').dataset.videoScope='account-b:records';document.querySelector('main').replaceChildren();xrCardCalls.length=0;xrAdd('公告');});
 check(await page.evaluate(()=>xrCardCalls.length)===1,'切換帳號必須進場');
 await page.evaluate(()=>{xrCardCalls.length=0;for(let i=0;i<15;i++)xrAdd(`上限 ${i}`);});
 check(await page.evaluate(()=>xrCardCalls.length)===12,'同批最多十二張卡片進場');
 await page.evaluate(()=>{xrCardCalls.length=0;xrAdd('既有動畫','data-video-entrance');});
 check(await page.evaluate(()=>xrCardCalls.length)===0,'保留 data-video-entrance 排除');
 await page.evaluate(()=>{xrCardCalls.length=0;const card=xrAdd('隱藏標題');card.querySelector('h2').hidden=true;});
 await page.evaluate(()=>{const card=[...document.querySelectorAll('.editor-card')].at(-1);card.remove();xrCardCalls.length=0;const replacement=xrAdd('隱藏標題');replacement.querySelector('h2').hidden=true;});
 check(await page.evaluate(()=>xrCardCalls.length)===1,'隱藏 heading 不作為卡片身份');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>{xrCardCalls.length=0;xrAdd('減少動畫');});
 check(await page.evaluate(()=>xrCardCalls.length)===0,'減少動畫不得建立動畫');
 await page.emulateMedia({reducedMotion:'no-preference'});
 for(const initial of [false,true]){
  await page.evaluate(async initial=>{
   const {videoEntrance}=await import('/src/video-interactions.js');
   const main=document.querySelector('main');main.replaceChildren();main.dataset.videoScope=`fast-api:${initial}`;xrCardCalls.length=0;
   window.xrPageEntrance=videoEntrance(main,{initial,key:`fast-api:${initial}`});
   for(const title of ['快速公告','快速作業','快速活動'])xrAdd(title);
  },initial);
  check(await page.evaluate(()=>document.querySelector('main').hasAttribute('data-video-entrance')&&xrCardCalls.length===0),`畫面動畫期間排除卡片 ${initial}`);
  await page.evaluate(()=>xrPageEntrance);
  check(await page.evaluate(()=>JSON.stringify(xrCardCalls.map(call=>call.delay)))==='[0,22,44]',`畫面動畫結束後卡片只依序進場一次 ${initial}`);
  await page.evaluate(()=>{document.querySelector('main').replaceChildren();xrCardCalls.length=0;for(const title of ['快速公告','快速作業','快速活動'])xrAdd(title);});
  check(await page.evaluate(()=>xrCardCalls.length)===0,`快速 API 同 scope 輪詢不重播 ${initial}`);
 }
 await page.evaluate(async()=>{const {videoEntrance}=await import('/src/video-interactions.js');xrCardCalls.length=0;window.xrCardEntrance=videoEntrance(xrAdd('直接卡片動畫'),{key:'direct-card'});});
 check(await page.evaluate(()=>xrCardCalls.length)===0,'直接卡片 videoEntrance 期間保留排除');
 await page.evaluate(()=>xrCardEntrance);
 check(await page.evaluate(()=>xrCardCalls.length)===1,'直接卡片 videoEntrance 結束補掃一次');
 await page.evaluate(()=>{document.querySelector('main').replaceChildren();xrCardCalls.length=0;for(const label of ['國文','英文','數學']){const tile=document.createElement('article');tile.className='summary-tile';tile.innerHTML=`<small>${label}</small><strong>80</strong>`;document.querySelector('main').append(tile);}});
 check(await page.evaluate(()=>JSON.stringify(xrCardCalls.map(call=>call.delay)))==='[0,22,44]','摘要卡片依序進場');
 await page.evaluate(()=>{xrCardCalls.length=0;document.querySelector('main').innerHTML='<article class="summary-tile"><small>國文</small><strong>95</strong></article>';});
 check(await page.evaluate(()=>xrCardCalls.length)===0,'摘要卡片相同可見標籤不重播');
 await page.evaluate(()=>{xrCardCalls.length=0;document.querySelector('main').dataset.videoScope='another-account:grades';document.querySelector('main').innerHTML='<article class="summary-tile"><small>國文</small><strong>95</strong></article>';});
 check(await page.evaluate(()=>xrCardCalls.length)===1,'摘要卡片換帳號仍進場');
 await page.evaluate(()=>xrStop());
 if(errors.length)throw Error(`${passed} passed; ${errors.length} failed: ${errors.join('; ')}`);
 return {passed};
}
