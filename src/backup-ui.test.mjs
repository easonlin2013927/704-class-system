import test from 'node:test';
import assert from 'node:assert/strict';
import {backupMarkup,previewText,mountBackupTools} from './backup-ui.js';
test('complete backup interface requires encryption passwords and explicit destructive confirmation, uses text-only previews and capability gating',async()=>{
 const markup=backupMarkup();for(const value of ['下載完整備份','上傳並檢查備份','還原全部資料','current-password','.704backup','data-backup-controls disabled'])assert.ok(markup.includes(value));
 assert.doesNotMatch(markup,/minlength=/);assert.match(markup,/name="backupPassword"[^>]*required/);assert.match(markup,/name="archivePassword"[^>]*required/);
 assert.ok(previewText({tables:4,rows:20,files:3,appVersion:'0.52.0',createdAt:'2026-12-15'}).includes('3 個附件'));
 const status={textContent:''},controls={disabled:true};const host={querySelector(selector){return selector==='[data-backup-capability]'?status:selector==='[data-backup-controls]'?controls:{};}};
 await mountBackupTools(host,{school:async()=>({})});assert.equal(controls.disabled,true);assert.match(status.textContent,/主機 API 尚未更新/);
});
