import {randomUUID,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {mkdir,stat,rm,open,readdir,lstat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {db} from './db.mjs';
import {verify} from './password.mjs';
import {limitLogin} from './login-limits.mjs';
import {exclusiveRecovery} from './recovery-gate.mjs';
import {exportSnapshot,unpackSnapshot,importSnapshot,copyRestoredFiles,uuidKey,MAX_BACKUP,requireBackupPassword,enoughSpace} from './full-backup-core.mjs';
import packageData from './package.json' with {type:'json'};
const root=resolve(process.env.CHAT_UPLOAD_DIR||'/data/chat-files');
const backups=resolve(process.env.BACKUP_DIR||join(root,'backups'));
const workRoot=join(backups,'.recovery-work');
const digest=value=>createHash('sha256').update(value).digest('hex');
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const stage=id=>{if(!uuidKey.test(id||''))fail(400,'工作編號不正確');return join(workRoot,id);};
const active=new Set(),uploads=new Set();let refreshRuntime=async()=>{};
export const setRecoveryRefresh=action=>{refreshRuntime=action;};
const safeError=error=>error.status?error.message:'備份或還原驗證失敗，原資料未被部分覆蓋。請聯絡維護人員。';
export async function migrateFullBackup(){
 await mkdir(workRoot,{recursive:true,mode:0o700});
 await db.query(`alter table system_backups704 add column if not exists format text not null default 'legacy-v1';alter table system_backups704 add column if not exists file_count integer not null default 0;
 create schema if not exists system_ops;
 create table if not exists system_ops.restore_jobs(id uuid primary key,owner_id uuid not null,ticket_hash text not null,status text not null,uploaded bigint not null default 0,total bigint not null,preview jsonb,error text not null default '',safety_backup uuid,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '24 hours');
 update system_ops.restore_jobs set status='failed',error='主機曾中斷，請重新上傳及驗證備份' where status not in ('done','failed');
 update system_backups704 set status='failed',error='主機曾中斷，請重新建立備份' where status='creating';`);
 // Private incomplete uploads never survive a process restart. Committed data is in PostgreSQL.
 for(const item of await readdir(workRoot,{withFileTypes:true})){
  if(item.isSymbolicLink())throw Error('Recovery work directory contains a link');
  if(item.isDirectory()&&(uuidKey.test(item.name)||item.name.startsWith('export-')))await rm(join(workRoot,item.name),{recursive:true,force:true});
 }
}
async function auth(user,password){
 if(user.role!=='admin')fail(403,'只有管理員可以備份或還原');
 await limitLogin(db,'restore:'+user.id,'restore:'+user.id,5);
 const row=(await db.query('select password_hash,disabled from accounts704 where id=$1',[user.id])).rows[0];
 if(typeof password!=='string'||password.length>256||!row||row.disabled||!await verify(password,row.password_hash))fail(403,'管理員目前密碼不正確');
}
async function snapshot(user,password){
 const id=randomUUID(),fileName='704-full-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+id.slice(0,8)+'.704backup';
 await db.query("insert into system_backups704(id,file_name,status,created_by,format) values($1,$2,'creating',$3,'full-v2')",[id,fileName,user.id]);
 try{const manifest=await exportSnapshot({db,root,destination:join(backups,fileName),password,workRoot,version:packageData.version});const size=(await stat(join(backups,fileName))).size;
  await db.query("update system_backups704 set status='ready',size_bytes=$2,table_count=$3,row_count=$4,file_count=$5,completed_at=now() where id=$1",[id,size,manifest.tables.length,manifest.tables.reduce((n,t)=>n+t.rows,0),manifest.files.length]);return {id,manifest};
 }catch(error){await rm(join(backups,fileName),{force:true});await db.query("update system_backups704 set status='failed',error=$2 where id=$1",[id,safeError(error)]);throw error;}
}
export async function startFullBackup(user,value){
 if(user.role!=='admin')fail(403,'只有管理員可以備份');requireBackupPassword(value?.backup_password);if(active.size)fail(409,'已有備份或還原工作執行中');
 const ticket=randomUUID();active.add(ticket);
 // Create a visible job before returning; actual work waits for this HTTP request to finish.
 const id=randomUUID(),fileName='704-full-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+id.slice(0,8)+'.704backup';
 try{await db.query("insert into system_backups704(id,file_name,status,created_by,format) values($1,$2,'creating',$3,'full-v2')",[id,fileName,user.id]);}catch(error){active.delete(ticket);throw error;}
 let password=value.backup_password;
 setImmediate(async()=>{try{await exclusiveRecovery(async()=>{const manifest=await exportSnapshot({db,root,destination:join(backups,fileName),password,workRoot,version:packageData.version});const size=(await stat(join(backups,fileName))).size;await db.query("update system_backups704 set status='ready',size_bytes=$2,table_count=$3,row_count=$4,file_count=$5,completed_at=now() where id=$1",[id,size,manifest.tables.length,manifest.tables.reduce((n,t)=>n+t.rows,0),manifest.files.length]);});}
 catch(error){await rm(join(backups,fileName),{force:true}).catch(()=>{});await db.query("update system_backups704 set status='failed',error=$2 where id=$1",[id,safeError(error)]).catch(()=>{});}finally{password=null;active.delete(ticket);}});
 return {id,status:'creating',format:'full-v2'};
}
export async function backupState(id){if(!uuidKey.test(id))fail(400,'工作編號不正確');return (await db.query('select id,status,error,format,file_count,table_count,row_count,size_bytes from system_backups704 where id=$1',[id])).rows[0]||fail(404,'找不到備份');}
async function owned(user,id){const job=(await db.query('select * from system_ops.restore_jobs where id=$1 and owner_id=$2 and expires_at>now()',[id,user.id])).rows[0];if(!job)fail(404,'找不到還原工作，請重新上傳');return job;}
export async function ticketStatus(id,ticket){
 if(!uuidKey.test(id||'')||typeof ticket!=='string'||!/^[a-f0-9]{64}$/.test(ticket))return null;
 const job=(await db.query('select status,uploaded,total,preview,error,safety_backup,ticket_hash from system_ops.restore_jobs where id=$1 and expires_at>now()',[id])).rows[0];
 if(!job||!timingSafeEqual(Buffer.from(job.ticket_hash,'hex'),Buffer.from(digest(ticket),'hex')))return null;delete job.ticket_hash;return job;
}
export async function newRestore(user,value){
 if(user.role!=='admin')fail(403,'只有管理員可以還原');if(active.size)fail(409,'已有備份或還原工作執行中');
 if(!Number.isSafeInteger(value?.size)||value.size<68||value.size>MAX_BACKUP)fail(400,'請選擇 8 GB 以內的完整備份');
 const outstanding=await db.query("select count(*)::int as n from system_ops.restore_jobs where owner_id=$1 and status not in ('done','failed') and expires_at>now()",[user.id]);if(outstanding.rows[0].n>=2)fail(429,'請先完成或取消既有還原工作');
 await enoughSpace(backups,value.size*3);const id=randomUUID(),ticket=randomBytes(32).toString('hex');await mkdir(stage(id),{mode:0o700});await writeEmpty(join(stage(id),'archive'));
 await db.query("insert into system_ops.restore_jobs(id,owner_id,ticket_hash,status,total) values($1,$2,$3,'uploading',$4)",[id,user.id,digest(ticket),value.size]);return {id,ticket};
}
async function writeEmpty(path){const file=await open(path,'wx',0o600);await file.close();}
export async function uploadRestore(user,id,offset,req){
 const job=await owned(user,id);if(job.status!=='uploading'||uploads.has(id)||!Number.isSafeInteger(offset)||offset!==Number(job.uploaded))fail(409,'上傳進度不符，請重新選擇備份');uploads.add(id);
    const file=await open(join(stage(id),'archive'),'r+');let bytes=0;
 try{for await(const chunk of req){bytes+=chunk.length;if(bytes>2*1024**2||offset+bytes>Number(job.total))fail(413,'備份分段超過限制');let written=0;while(written<chunk.length){const result=await file.write(chunk,written,chunk.length-written,offset+bytes-chunk.length+written);if(!result.bytesWritten)throw Error('Write failed');written+=result.bytesWritten;}}if(!bytes)fail(400,'上傳內容是空的');await db.query('update system_ops.restore_jobs set uploaded=$2 where id=$1',[id,offset+bytes]);return {uploaded:offset+bytes};}
 finally{await file.close();uploads.delete(id);}
}
const updateJob=(id,status,extra={})=>db.query('update system_ops.restore_jobs set status=$2,error=$3,preview=coalesce($4::jsonb,preview),safety_backup=coalesce($5::uuid,safety_backup) where id=$1',[id,status,extra.error||'',extra.preview?JSON.stringify(extra.preview):null,extra.safety||null]);
export async function validateRestore(user,id,value){
 const job=await owned(user,id);requireBackupPassword(value?.backup_password);if(job.status!=='uploading'||Number(job.uploaded)!==Number(job.total)||uploads.has(id))fail(409,'備份尚未完整上傳');if(active.size)fail(409,'已有備份或還原工作執行中');
 active.add(id);await updateJob(id,'validating');let password=value.backup_password;
 setImmediate(async()=>{try{await exclusiveRecovery(async()=>{
  const directory=join(stage(id),'contents'),manifest=await unpackSnapshot({archive:join(stage(id),'archive'),password,directory});
  const client=await db.connect();let summary;
  try{await client.query('begin');await client.query("set local lock_timeout='10s'");summary=await importSnapshot({client,manifest,directory,dryRun:true});await client.query('rollback');}catch(error){await client.query('rollback');throw error;}finally{client.release();}
  await updateJob(id,'validated',{preview:{...summary,createdAt:manifest.createdAt,appVersion:manifest.appVersion,accounts:manifest.tables.find(t=>t.name==='accounts704')?.rows||0,announcements:manifest.tables.find(t=>t.name==='announcements704')?.rows||0}});
 });}catch(error){await updateJob(id,'failed',{error:safeError(error)}).catch(()=>{});await rm(stage(id),{recursive:true,force:true}).catch(()=>{});}finally{password=null;active.delete(id);}});
 return {status:'validating'};
}
export async function commitRestore(user,id,value){
 await auth(user,value?.current_password);requireBackupPassword(value?.backup_password);if(value?.confirmation!=='還原全部資料')fail(400,'請輸入「還原全部資料」確認');const job=await owned(user,id);if(job.status!=='validated'||active.size)fail(409,'請先完成備份驗證');
 active.add(id);await updateJob(id,'restoring');let password=value.backup_password;
 setImmediate(async()=>{let files=new Map(),committed=false;try{await exclusiveRecovery(async()=>{
  // Authenticate/decrypt the encrypted upload again rather than trusting a previous preview.
  const directory=join(stage(id),'apply');const manifest=await unpackSnapshot({archive:join(stage(id),'archive'),password,directory});
  const safety=await snapshot(user,password);await updateJob(id,'restoring',{safety:safety.id});files=await copyRestoredFiles({root,directory,manifest});
  const client=await db.connect();try{await client.query('begin');await client.query("set local lock_timeout='10s'");const summary=await importSnapshot({client,manifest,directory,fileMap:files});await client.query("update system_ops.restore_jobs set status='done',preview=$2,error='' where id=$1",[id,JSON.stringify({...summary,createdAt:manifest.createdAt,appVersion:manifest.appVersion})]);await client.query('commit');committed=true;}catch(error){await client.query('rollback');throw error;}finally{client.release();}
  await refreshRuntime();
 });}catch(error){if(!committed)await updateJob(id,'failed',{error:safeError(error)}).catch(()=>{});}finally{if(!committed)for(const key of files.values())await rm(join(root,key),{force:true}).catch(()=>{});password=null;await rm(stage(id),{recursive:true,force:true}).catch(()=>{});active.delete(id);}});
 return {status:'restoring'};
}
export async function cancelRestore(user,id){const job=await owned(user,id);if(active.has(id)||uploads.has(id)||['restoring','validating'].includes(job.status))fail(409,'工作執行中，不能取消');await updateJob(id,'failed',{error:'使用者已取消'});await rm(stage(id),{recursive:true,force:true});return {ok:true};}
export async function cleanupRestoreUploads(){
 const expired=(await db.query("select id from system_ops.restore_jobs where expires_at<now() and status not in ('restoring','validating')")).rows;
 for(const row of expired){if(active.has(row.id)||uploads.has(row.id))continue;await rm(stage(row.id),{recursive:true,force:true});await db.query('delete from system_ops.restore_jobs where id=$1',[row.id]);}
}
