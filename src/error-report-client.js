// Self-contained so the same handler also works in inline boot/Worker/SW pages.
export function bindErrorReport(root,{fetchImpl=globalThis.fetch,context=globalThis,endpoint='https://704-announcement-api.easonlin2013927.workers.dev/public/error-reports'}={}){
 const button=root.querySelector('.error-report-button'),status=root.querySelector('.error-report-status');
 if(!button?.dataset||!status)return;
 let busy=false,completed=false,reportId='',reportKey='';
 const reset=({code,time}={})=>{
  if(code)button.dataset.errorCode=code;
  if(time)button.dataset.errorTime=time;
  if(busy)return;
  completed=false;reportId='';reportKey='';button.disabled=false;button.textContent='回報問題';status.textContent='';
 };
 const submit=async()=>{
  if(busy||completed)return;
  if(context.navigator?.onLine===false){status.textContent='目前沒有網路，請恢復連線後再回報。（SYS-RPT-005）';return;}
  const key=[button.dataset.errorCode,button.dataset.errorTime,button.dataset.requestId].join('|');
  if(reportKey!==key){
   try{
    if(context.crypto?.randomUUID)reportId=context.crypto.randomUUID();
    else{const bytes=context.crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');reportId=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');}
    reportKey=key;
   }catch{status.textContent='此瀏覽器暫時無法送出安全的問題回報。（SYS-RPT-007）';return;}
  }
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  busy=true;button.disabled=true;button.textContent='正在回報…';status.textContent='';
  try{
   const pathname=context.location?.pathname||'',hash=context.location?.hash||'';
   const portal=(pathname.match(/\/(student|teacher|assistant|admin)(?:\/|$)/)||hash.match(/^#\/(student|teacher|assistant|admin)(?:\/|$)/))?.[1]||'unknown';
   const payload={reportId,errorCode:button.dataset.errorCode,occurredAt:button.dataset.errorTime,requestId:button.dataset.requestId||'',version:button.dataset.appVersion||'unknown',portal};
   const response=await fetchImpl(endpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal,cache:'no-store'});
   const result=await response.json();
   if(response.status===202){status.textContent='已收到回報，正在確認 GitHub 是否已建立問題；請稍後再按一次確認。（SYS-RPT-008）';return;}
   if(!response.ok){
    const messages={'SYS-RPT-001':'回報服務尚未完成設定，請通知維護人員。','SYS-RPT-002':'回報服務的 GitHub 權限需要更新，請通知維護人員。','SYS-RPT-003':'回報次數已達上限，請稍後再試。','SYS-RPT-004':'GitHub 暫時無法處理回報，請稍後再試。','SYS-RPT-006':'回報資料無法辨識，請重新開啟系統後再試。','SYS-RPT-007':'回報服務暫時無法使用，請稍後再試。'};
    const code=Object.hasOwn(messages,result.supportCode)?result.supportCode:'SYS-RPT-007';
    status.textContent=messages[code]+'（'+code+'）';return;
   }
   if(!/^https:\/\/github\.com\/easonlin2013927\/704-class-system\/issues\/[1-9][0-9]*$/.test(result.issueUrl||''))throw Error('Invalid report response');
   completed=true;button.textContent='已回報';
   status.textContent=result.reused?'這次問題已回報，無須重複建立。 ':'問題已自動建立，無須填寫其他資料。 ';
   const link=(root.ownerDocument||root).createElement('a');link.href=result.issueUrl;link.target='_blank';link.rel='noopener noreferrer';link.textContent='查看 Issue #'+result.number;status.append(link);
  }catch{status.textContent='回報結果尚未確認，請稍後再按一次；系統會檢查重複回報。（SYS-RPT-005）';}
  finally{clearTimeout(timeout);busy=false;button.disabled=completed;if(!completed)button.textContent='重試回報';}
 };
 button.addEventListener('click',submit);
 return {reset,submit};
}
