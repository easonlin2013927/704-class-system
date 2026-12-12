export const ERROR_WIKI='https://github.com/easonlin2013927/704-class-system/wiki/System-Error-Codes';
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
export function codeForStatus(status){
 if([504,522,524].includes(status))return 'SYS-HOST-002';
 if([525,526].includes(status))return 'SYS-HOST-003';
 if([502,503,520,521,523,527,530].includes(status))return 'SYS-HOST-001';
 return 'SYS-API-001';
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
 return `<section class="maintenance-card offline-card" aria-labelledby="system-error-title"><div class="maintenance-icon">${errorSvg(item.icon)}</div><p class="maintenance-brand">704 班級系統</p><h1 id="system-error-title">${item.title}</h1><p class="maintenance-description" role="status">${item.message}</p><button type="button" id="system-error-retry">${errorSvg('<path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 11.5-1L20 9M4 15l2.5 3A7 7 0 0 0 18 17"/>')}<span>${item.reload?'重新載入':'重新檢查'}</span></button><div class="system-error-details"><p>錯誤代碼 <strong>${code}</strong></p>${requestId?`<p>參考編號 <code>${escape(requestId)}</code></p>`:''}<p><time>${escape(time)}</time>${version?` · v${escape(version)}`:''}</p><p id="system-error-retry-status" role="status"></p><a href="${ERROR_WIKI}" target="_blank" rel="noopener noreferrer">錯誤代碼說明</a></div></section>`;
}
// Also used by the Worker and the inline boot guard: no external files are needed.
export const errorPageStyle=`.system-error-screen[hidden]{display:none}.system-error-screen *{box-sizing:border-box}.system-error-screen{box-sizing:border-box;margin:0;width:100%;height:100dvh;max-width:none;max-height:none;border:0;position:fixed;inset:0;z-index:100002;display:grid;place-items:center;overflow:auto;padding:24px;min-height:100dvh;background:radial-gradient(ellipse at 50% 42%,#15191e,#050607);color:#f4f6f8;font:16px/1.7 system-ui,sans-serif}.system-error-screen .maintenance-card{width:min(100%,480px);padding:36px 28px 28px;border:1px solid #30353c;border-radius:20px;background:#111418;text-align:center}.system-error-screen .maintenance-icon{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 24px;border:1px solid #654c38;border-radius:18px;color:#f0b68c;background:#30251e}.system-error-screen .maintenance-icon svg{width:32px;height:32px}.system-error-screen .maintenance-brand{color:#a5afbb;font-size:13px;margin:0 0 12px}#system-error-title{font-size:clamp(24px,4vw,32px);line-height:1.4;margin:0 0 16px}.system-error-screen .maintenance-description{color:#b2bbc6;font-size:15px;line-height:1.85;margin:0}.system-error-screen button{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;margin-top:28px;padding:10px 20px;border:1px solid #4a5665;border-radius:10px;background:#28323f;color:#f4f6f8;font:inherit;cursor:pointer}.system-error-screen button svg{width:18px;height:18px}.system-error-screen button:disabled{opacity:.65;cursor:wait}.system-error-screen :focus-visible{outline:2px solid #f1c979;outline-offset:4px}.system-error-details{margin-top:24px;padding-top:16px;border-top:1px solid #2b3037;font-size:12px;color:#a5afbb;overflow-wrap:anywhere}.system-error-details p{margin:5px 0}.system-error-details strong,.system-error-details code{color:#e1e8f0}.system-error-details a{color:#bfd7f3}.is-system-error{overflow:hidden}.is-system-error #app{visibility:hidden}#offline-screen.system-error-screen{z-index:100003}#system-error-retry-status:empty{display:none}@media(max-width:480px){.system-error-screen{padding:16px}.system-error-screen .maintenance-card{padding:28px 20px 24px}}`;
export function errorDocument(code,details={}){
 return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>系統狀態｜704班級系統</title><style>${errorPageStyle}</style></head><body><main class="system-error-screen">${errorCard(code,details)}</main><script>document.getElementById('system-error-retry').onclick=function(){location.reload()};</script></body></html>`;
}
