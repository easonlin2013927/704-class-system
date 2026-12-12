export const maintenanceMessage='系統目前檢修中，請稍後再試';

export function applyLoginMaintenance(root,role,enabled) {
  const blocked=role!=='admin'&&enabled===true;
  const notice=root.querySelector('#login-maintenance');
  const controls=root.querySelector('#login-access');
  if(notice){notice.textContent=maintenanceMessage;notice.hidden=!blocked;}
  if(controls)controls.disabled=blocked;
}

export async function mountMaintenanceSettings(host,cloud) {
  const toggle=host.querySelector('input');
  const button=host.querySelector('button');
  const status=host.querySelector('[role="status"]');
  button.disabled=true;
  try{
    const value=await cloud.maintenanceSettings();
    if(!host.isConnected)return;
    toggle.checked=value.enabled;
    status.textContent=value.enabled?'檢修模式已啟用，只有管理員可以登入。':'檢修模式已關閉。';
    button.disabled=false;
  }catch(error){if(host.isConnected)status.textContent=error.message;return;}
  button.onclick=async()=>{
    button.disabled=true;
    try{
      const value=await cloud.saveMaintenance(toggle.checked);
      if(!host.isConnected)return;
      toggle.checked=value.enabled;
      status.textContent=value.enabled?'檢修模式已啟用，只有管理員可以登入。':'檢修模式已關閉。';
    }catch(error){if(host.isConnected)status.textContent=error.message;}
    finally{if(host.isConnected)button.disabled=false;}
  };
}
