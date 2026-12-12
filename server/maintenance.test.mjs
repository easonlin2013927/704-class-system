import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createMaintenance,maintenanceSchema,maintenanceMessage} from './maintenance.mjs';

test('maintenance persists, denies non-admin roles, and can be disabled by an admin',async()=>{
  const db=new PGlite();
  try{
    await db.exec(maintenanceSchema);
    const service=createMaintenance(db),admin={role:'admin'};
    assert.equal((await service.status()).enabled,false);
    await service.settings(admin,'PUT',{enabled:true});
    await db.exec(maintenanceSchema);
    const restarted=createMaintenance(db);
    for(const role of ['student','teacher','assistant']) {
      await assert.rejects(restarted.assertAccess(role),{status:503,code:'SYSTEM_MAINTENANCE',message:maintenanceMessage});
      await assert.rejects(restarted.settings({role,permissions:{site_settings:true}},'PUT',{enabled:false}),{status:403});
      await assert.rejects(restarted.settings({role},'GET'),{status:403});
    }
    await restarted.assertAccess('admin');
    await assert.rejects(restarted.settings(admin,'PUT',{enabled:'false'}),{status:400});
    await restarted.settings(admin,'PUT',{enabled:false});
    for(const role of ['student','teacher','assistant','admin'])await restarted.assertAccess(role);
  }finally{await db.close();}
});
