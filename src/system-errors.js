import {ERROR_REPORT_SCRIPT} from './generated-error-report-script.js';
export const ERROR_WIKI='https://github.com/easonlin2013927/704-class-system/wiki/System-Error-Codes';
export const errorWikiUrl=code=>code==='SYS-WEB-006'?'https://github.com/easonlin2013927/704-class-system/wiki/SYS-WEB-006':ERROR_WIKI;
const server='<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M17 6.5h-3M17 17.5h-3"/>';
const clock='<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
const network='<path d="m3 3 18 18M2 9a16 16 0 0 1 3-2M9 5.3A16 16 0 0 1 22 9M5 13a11 11 0 0 1 3-2M13 10a11 11 0 0 1 6 3M8.5 16.5a5 5 0 0 1 7 0M12 20h.01"/>';
const file='<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 12v4m0 3h.01"/>';
export const systemErrors={
 'SYS-REQ-001':{title:'目前無法完成這個操作',message:'請確認使用的系統入口或操作內容，若持續發生，請聯絡維護人員。',icon:file},
 'SYS-NET-001':{title:'目前沒有網際網路',message:'請檢查 Wi-Fi、行動網路或網路線，再重新檢查。',icon:network},
 'SYS-NET-002':{title:'暫時無法連接系統',message:'請確認網路連線，稍後再試。若持續發生，請將此畫面提供給維護人員。',icon:network},
 'SYS-NET-003':{title:'系統回應時間較長',message:'連線等候時間已到，請稍後重新檢查。',icon:clock},
 'SYS-NET-004':{title:'暫時無法連接系統網站',message:'目前無法確認網站連線，請檢查網路或稍後重新檢查。',icon:network},
 'SYS-HOST-001':{title:'系統主機暫時無法使用',message:'系統服務目前無法連線，請稍後再試。',icon:server},
 'SYS-HOST-002':{title:'系統主機回應逾時',message:'系統主機未能及時回應，請稍後再試。',icon:clock},
 'SYS-HOST-003':{title:'系統安全連線暫時異常',message:'目前無法建立安全的主機連線，請稍後再試。',icon:'<path d="m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7zM12 8v5m0 4h.01"/>'},
 'SYS-HOST-004':{title:'系統主機回應異常',message:'目前無法取得正常的系統內容，請稍後再試。',icon:server},
 'SYS-API-001':{title:'系統暫時發生問題',message:'系統未能完成這次操作，請稍後再試。',icon:server},
 'SYS-API-002':{title:'系統資料回應異常',message:'目前無法讀取系統回應，請稍後再試。',icon:file},
 'SYS-WEB-001':{title:'畫面暫時發生問題',message:'請重新載入系統。如果問題持續發生，請將此畫面提供給維護人員。',icon:file,reload:true},
 'SYS-WEB-002':{title:'系統畫面載入失敗',message:'部分必要檔案未能載入，請確認網路後重新載入系統。',icon:file,reload:true},
 'SYS-WEB-003':{title:'目前無法開啟系統',message:'網站暫時無法載入，請稍後重新載入。',icon:file,reload:true},
};
Object.assign(systemErrors,{
 'SYS-REQ-002':{title:'目前無法接受此連線來源',message:'請使用管理員提供的正式系統入口。',icon:file},
 'SYS-REQ-003':{title:'找不到這個系統功能',message:'請重新開啟正式入口；若持續發生，請回報問題。',icon:file},
 'SYS-REQ-004':{title:'系統操作方式不相容',message:'請更新系統後再試，或回報此問題。',icon:file},
 'SYS-REQ-005':{title:'這次傳送的內容過大',message:'請縮小單次傳送的內容，或通知維護人員。',icon:file},
 'SYS-EDGE-001':{title:'系統連線暫時受到限制',message:'連線收到額外的存取限制，請稍後再試或回報問題。',icon:network},
 'SYS-EDGE-002':{title:'系統連線過於頻繁',message:'請稍候再試，暫時不要持續重新整理。',icon:clock},
 'SYS-HOST-005':{title:'暫時無法建立主機連線',message:'連線入口未能連接系統主機，請稍後再試。',icon:server},
 'SYS-HOST-006':{title:'系統主機回應了其他網址',message:'系統連線設定可能需要調整，請回報問題。',icon:server},
 'SYS-HOST-007':{title:'系統回傳了非預期的網頁',message:'目前無法取得所需的系統資料，請稍後再試。',icon:file},
 'SYS-HOST-008':{title:'系統回應的資料類型異常',message:'系統主機提供了不相容的內容格式，請回報問題。',icon:file},
 'SYS-HOST-009':{title:'系統閘道暫時異常',message:'連線入口未取得正常的主機回應，請稍後再試。',icon:server},
 'SYS-HOST-010':{title:'系統服務暫時不可用',message:'系統主機目前無法提供服務，請稍後再試。',icon:server},
 'SYS-HOST-011':{title:'系統主機回應無法辨識',message:'連線入口收到非預期的主機錯誤，請回報問題。',icon:server},
 'SYS-HOST-012':{title:'系統主機拒絕了連線',message:'系統主機未接受連線，請稍後再試。',icon:server},
 'SYS-HOST-013':{title:'連接系統主機逾時',message:'連線入口未能及時連到系統主機，請稍後再試。',icon:clock},
 'SYS-HOST-014':{title:'目前找不到系統主機',message:'連線入口暫時無法到達系統主機，請稍後再試。',icon:server},
 'SYS-HOST-015':{title:'系統主機處理時間過長',message:'主機未能及時完成回應，請稍後再試。',icon:clock},
 'SYS-HOST-016':{title:'系統安全連線建立失敗',message:'連線入口與主機的安全交握未能完成，請回報問題。',icon:server},
 'SYS-HOST-017':{title:'系統主機憑證異常',message:'主機憑證未能通過檢查，請通知維護人員。',icon:server},
 'SYS-HOST-018':{title:'系統主機傳輸異常',message:'上游傳輸服務發生問題，請稍後再試。',icon:server},
 'SYS-HOST-019':{title:'系統上游服務暫時異常',message:'連線平台回報上游服務問題，請回報問題。',icon:server},
 'SYS-HOST-020':{title:'系統主機等待逾時',message:'連線入口的主機等待時間已到，請稍後再試。',icon:clock},
 'SYS-HOST-021':{title:'系統閘道等待逾時',message:'上游閘道未能及時取得回應，請稍後再試。',icon:clock},
 'SYS-API-003':{title:'系統資料無法解析',message:'回應內容不是完整且可讀取的系統資料，請稍後再試。',icon:file},
 'SYS-API-004':{title:'系統資料結構異常',message:'回應的資料結構不符合預期，請回報問題。',icon:file},
 'SYS-API-005':{title:'系統健康檢查異常',message:'目前無法確認系統已恢復正常，請稍後再試。',icon:server},
 'SYS-API-006':{title:'系統內部處理發生錯誤',message:'主機未能完成這次處理，請回報問題。',icon:server},
 'SYS-API-007':{title:'系統功能尚無法使用',message:'主機尚未支援這次操作，請通知維護人員。',icon:server},
 'SYS-API-008':{title:'系統儲存資源不足',message:'主機回報儲存資源不足，請通知維護人員。',icon:server},
 'SYS-NET-005':{title:'等待系統連線逾時',message:'未能及時收到回應，請確認網路後再試。',icon:clock},
 'SYS-NET-006':{title:'系統資料接收逾時',message:'已開始連線，但資料未能及時接收完成，請稍後再試。',icon:clock},
 'SYS-NET-007':{title:'附件下載中斷',message:'未能完整接收附件，請確認網路後重新下載。',icon:network},
 'SYS-NET-008':{title:'附件串流接收中斷',message:'接收檔案途中連線中斷，請稍後重新下載。',icon:network},
 'SYS-NET-009':{title:'確認登入狀態逾時',message:'未能及時確認原有登入，請稍後重新確認。',icon:clock},
 'SYS-NET-010':{title:'系統網站回報異常',message:'網站連線檢查收到錯誤回應，請稍後再試。',icon:network},
 'SYS-NET-011':{title:'網站連線檢查失敗',message:'無法完成網站連線檢查，請確認網路後再試。',icon:network},
 'SYS-NET-012':{title:'網站連線檢查逾時',message:'網站連線檢查等候時間已到，請稍後再試。',icon:clock},
 'SYS-WEB-004':{title:'系統程式檔載入失敗',message:'必要程式未能載入，請確認網路後重新載入系統。',icon:file,reload:true},
 'SYS-WEB-005':{title:'系統樣式檔載入失敗',message:'畫面樣式未能載入，請重新載入系統。',icon:file,reload:true},
 'SYS-WEB-006':{title:'系統背景處理發生異常',message:'部分畫面操作未能完成，請回報問題後重新載入。',icon:file,reload:true},
 'SYS-WEB-007':{title:'系統畫面執行異常',message:'畫面程式發生錯誤，請回報問題後重新載入。',icon:file,reload:true},
 'SYS-WEB-008':{title:'系統頁面回應異常',message:'網站未能提供正常頁面，請稍後重新載入。',icon:file,reload:true},
 'SYS-WEB-009':{title:'系統頁面連線失敗',message:'無法載入頁面且沒有可用快取，請恢復連線後重新載入。',icon:file,reload:true},
 'SYS-WEB-010':{title:'郵件操作頁面暫時無法開啟',message:'請恢復連線後重新開啟原郵件中的連結。',icon:file,reload:true},
 'SYS-WEB-011':{title:'找不到這個系統頁面',message:'請使用管理員提供的正式系統入口。',icon:file,reload:true},
 'SYS-RPT-001':{title:'問題回報尚未完成設定',message:'維護人員需要設定 GitHub 回報服務。',icon:server},
 'SYS-RPT-002':{title:'問題回報權限異常',message:'維護人員需要更新 GitHub 回報權限。',icon:server},
 'SYS-RPT-003':{title:'問題回報次數已達上限',message:'請稍後再試，避免重複回報。',icon:clock},
 'SYS-RPT-004':{title:'GitHub 暫時無法處理回報',message:'請稍後重試回報。',icon:server},
 'SYS-RPT-005':{title:'問題回報連線中斷',message:'請恢復連線後重試，系統會檢查重複回報。',icon:network},
 'SYS-RPT-006':{title:'問題回報資料無法辨識',message:'請重新開啟系統後再試。',icon:file},
 'SYS-RPT-007':{title:'問題回報服務暫時異常',message:'請稍後重試回報。',icon:server},
 'SYS-RPT-008':{title:'正在確認問題回報結果',message:'系統尚未確認 GitHub 是否已建立問題，請稍後再確認。',icon:clock},
});
export function codeForStatus(status){
 return ({403:'SYS-EDGE-001',429:'SYS-EDGE-002',500:'SYS-API-006',501:'SYS-API-007',507:'SYS-API-008',502:'SYS-HOST-009',503:'SYS-HOST-010',504:'SYS-HOST-021',520:'SYS-HOST-011',521:'SYS-HOST-012',522:'SYS-HOST-013',523:'SYS-HOST-014',524:'SYS-HOST-015',525:'SYS-HOST-016',526:'SYS-HOST-017',527:'SYS-HOST-018',530:'SYS-HOST-019'})[status]||'SYS-API-001';
}
export function systemError(code,details={}){
 const supportCode=Object.hasOwn(systemErrors,code)?code:'SYS-API-001';
 return Object.assign(new Error(systemErrors[supportCode].message),details,{supportCode});
}
export function reportSystemError(error){
 if(error.supportCode&&typeof window!=='undefined')window.dispatchEvent(new CustomEvent('system-failure',{detail:error}));
 return error;
}
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const errorSvg=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
export function errorCard(code,{requestId='',time=new Date().toISOString(),version=''}={}){
 code=Object.hasOwn(systemErrors,code)?code:'SYS-API-001';
 const item=systemErrors[code];
 return `<section class="maintenance-card offline-card" aria-labelledby="system-error-title"><div class="maintenance-icon">${errorSvg(item.icon)}</div><p class="maintenance-brand">704 班級系統</p><h1 id="system-error-title">${item.title}</h1><p class="maintenance-description" role="status">${item.message}</p><button type="button" id="system-error-retry">${errorSvg('<path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 11.5-1L20 9M4 15l2.5 3A7 7 0 0 0 18 17"/>')}<span>${item.reload?'重新載入':'重新檢查'}</span></button><button type="button" id="system-error-report" class="error-report-button" data-error-code="${code}" data-error-time="${escape(time)}" data-request-id="${escape(requestId)}" data-app-version="${escape(version||'unknown')}">回報問題</button><p id="system-error-report-status" class="error-report-status" role="status" aria-live="polite"></p><p class="error-report-privacy">按下即將診斷代碼等資訊公開回報至 GitHub，不包含帳號或表單內容。</p><div class="system-error-details"><p>錯誤代碼 <strong>${code}</strong></p>${requestId?`<p>參考編號 <code>${escape(requestId)}</code></p>`:''}<p><time>${escape(time)}</time>${version?` · v${escape(version)}`:''}</p><p id="system-error-retry-status" role="status"></p><a href="${errorWikiUrl(code)}" target="_blank" rel="noopener noreferrer">錯誤代碼說明</a></div></section>`;
}
// Also used by the Worker and the inline boot guard: no external files are needed.
export const errorPageStyle=`.system-warning-notice{position:fixed;z-index:100001;bottom:16px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;flex-wrap:wrap;width:max-content;max-width:calc(100vw - 32px);padding:12px 16px;border:1px solid #654c38;border-radius:12px;background:#202020;color:#f4f6f8;box-shadow:0 4px 20px #0005;font:14px/1.6 system-ui,sans-serif}.system-warning-notice a{color:#fff;text-decoration:underline;text-underline-offset:3px}.system-warning-notice button{padding:6px 10px;border:1px solid #666;border-radius:6px;background:#303030;color:inherit;cursor:pointer}.system-warning-notice :focus-visible{outline:2px solid #f1c979;outline-offset:3px}.system-error-screen[hidden]{display:none}.system-error-screen *{box-sizing:border-box}.system-error-screen{box-sizing:border-box;margin:0;width:100%;height:100dvh;max-width:none;max-height:none;border:0;position:fixed;inset:0;z-index:100002;display:grid;place-items:center;align-items:safe center;overflow:auto;padding:24px;min-height:100dvh;background:radial-gradient(ellipse at 50% 42%,#15191e,#050607);color:#f4f6f8;font:16px/1.7 system-ui,sans-serif}.system-error-screen .maintenance-card{width:min(100%,480px);padding:36px 28px 28px;border:1px solid #30353c;border-radius:20px;background:#111418;text-align:center}.system-error-screen .maintenance-icon{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 24px;border:1px solid #654c38;border-radius:18px;color:#f0b68c;background:#30251e}.system-error-screen .maintenance-icon svg{width:32px;height:32px}.system-error-screen .maintenance-brand{color:#a5afbb;font-size:13px;margin:0 0 12px}#system-error-title{font-size:clamp(24px,4vw,32px);line-height:1.4;margin:0 0 16px}.system-error-screen .maintenance-description{color:#b2bbc6;font-size:15px;line-height:1.85;margin:0}.system-error-screen button{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;margin-top:28px;padding:10px 20px;border:1px solid #4a5665;border-radius:10px;background:#28323f;color:#f4f6f8;font:inherit;cursor:pointer}.system-error-screen button svg{width:18px;height:18px}.system-error-screen button:disabled{opacity:.65;cursor:wait}.system-error-screen :focus-visible{outline:2px solid #f1c979;outline-offset:4px}.system-error-screen .error-report-button{margin-left:8px;background:#171e27}.system-error-screen .error-report-status,.system-error-screen .error-report-privacy{font-size:12px;line-height:1.7;color:#a5afbb;margin:12px 0 0}.error-report-status a{color:#bfd7f3}.error-report-status:empty{display:none}.system-error-details{margin-top:24px;padding-top:16px;border-top:1px solid #2b3037;font-size:12px;color:#a5afbb;overflow-wrap:anywhere}.system-error-details p{margin:5px 0}.system-error-details strong,.system-error-details code{color:#e1e8f0}.system-error-details a{color:#bfd7f3}.is-system-error{overflow:hidden}.is-system-error #app{visibility:hidden}#offline-screen.system-error-screen{z-index:100003}#system-error-retry-status:empty{display:none}@media(max-width:480px){.system-error-screen{padding:16px}.system-error-screen .maintenance-card{padding:28px 20px 24px}}`;
export function errorDocument(code,details={}){
 return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>系統狀態｜704班級系統</title><style>${errorPageStyle}</style></head><body><main class="system-error-screen">${errorCard(code,details)}</main><script>document.getElementById('system-error-retry').onclick=function(){location.reload()};document.querySelector('time').textContent=new Date().toISOString();document.querySelector('.error-report-button').dataset.errorTime=document.querySelector('time').textContent;(${ERROR_REPORT_SCRIPT.replace(/<\/script/gi,'<\\/script')})(document);</script></body></html>`;
}
