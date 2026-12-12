export const maintenanceMessage='系統目前檢修中，請稍後再試';
export const maintenanceSchema=`
 create table if not exists system_maintenance704(
   id integer primary key check(id=1),
   enabled boolean not null default false,
   updated_at timestamptz not null default now()
 );
 insert into system_maintenance704(id) values(1) on conflict do nothing;
`;

export function createMaintenance(db) {
  async function status() {
    const row=(await db.query('select enabled,updated_at from system_maintenance704 where id=1')).rows[0];
    if(!row)throw new Error('Maintenance configuration unavailable');
    return {...row,message:maintenanceMessage};
  }
  return {
    status,
    async assertAccess(role) {
      if(role==='admin')return;
      if((await status()).enabled) {
        throw Object.assign(new Error(maintenanceMessage),{status:503,code:'SYSTEM_MAINTENANCE'});
      }
    },
    async settings(user,method,value) {
      if(user.role!=='admin')throw Object.assign(new Error('只有管理員可以設定檢修模式'),{status:403});
      if(method==='GET')return status();
      if(typeof value?.enabled!=='boolean')throw Object.assign(new Error('檢修模式設定格式錯誤'),{status:400});
      await db.query('update system_maintenance704 set enabled=$1,updated_at=now() where id=1',[value.enabled]);
      return status();
    },
  };
}
