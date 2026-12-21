const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const taipeiTime=value=>value?new Date(value).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'尚無紀錄';
export function maintenanceDescription(banner){
 const plan=banner?.maintenance?.schedule;
 if(plan?.active)return `${plan.reason}。預計恢復：${taipeiTime(plan.endsAt)}（台北時間）。`;
 return '檢修結束後即可重新登入。';
}
export function maintenanceNotice(banner){
 const plan=banner?.maintenance?.schedule;
 if(!plan?.upcoming)return '';
 return `<aside class="maintenance-plan-notice" role="status"><strong>系統檢修預告</strong><p>${escape(plan.reason)}</p><p>${escape(taipeiTime(plan.startsAt))} 至 ${escape(taipeiTime(plan.endsAt))}（台北時間）</p></aside>`;
}
