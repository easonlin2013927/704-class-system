import {createHash,randomBytes,scrypt as derive,createCipheriv,createDecipheriv} from 'node:crypto';
import {promisify} from 'node:util';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,mkdtemp,readdir,lstat,stat,readFile,writeFile,open,rm,copyFile,statfs} from 'node:fs/promises';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Transform,Readable} from 'node:stream';
import {createGzip,createGunzip} from 'node:zlib';
import tar from 'tar-stream';
const scrypt=promisify(derive),MAGIC=Buffer.from('704BKP2\n');
export const uuidKey=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const MAX_BACKUP=8*1024**3,MAX_EXPANDED=20*1024**3;
const ephemeral=new Set(['sessions704','account_email_challenges704','account_security_codes704','school_mail_queue','school_mail_deliveries','school_push_subscriptions','school_push_delivery','system_backups704']);
const fail=message=>{throw Object.assign(Error(message),{status:400});};
const quote=value=>'"'+value.replaceAll('"','""')+'"';
export function requireBackupPassword(value){if(typeof value!=='string'||value.length===0||value.length>256)fail('請填寫備份密碼（最多 256 個字元），並另行妥善保存');return value;}
export async function fileHash(path){const hash=createHash('sha256');for await(const part of createReadStream(path))hash.update(part);return hash.digest('hex');}
export async function catalog(client){
 const columns=(await client.query(`select c.relname as name,a.attname as column,format_type(a.atttypid,a.atttypmod) as type,a.attnotnull as required,a.attgenerated as generated,a.attidentity as identity from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid where n.nspname='public' and c.relkind='r' and a.attnum>0 and not a.attisdropped order by c.relname,a.attnum`)).rows;
 const constraints=(await client.query(`select c.relname as name,con.conname as constraint,con.contype as kind,p.relname as parent,pg_get_constraintdef(con.oid) as definition from pg_constraint con join pg_class c on c.oid=con.conrelid join pg_namespace n on n.oid=c.relnamespace left join pg_class p on p.oid=con.confrelid where n.nspname='public' order by c.relname,con.conname`)).rows;
 const names=[...new Set(columns.map(row=>row.name))];
 if(!names.includes('accounts704')||names.some(name=>!/^([a-z][a-z0-9_]*704|school_[a-z0-9_]+|broadcast_[a-z0-9_]+)$/.test(name)))fail('資料庫含有不支援的資料表，請聯絡維護人員');
 // Accounts may point to a mailbox which in turn belongs to that account.
 // Insert this nullable pointer last while leaving every foreign key enabled.
 const mailboxEdge=c=>c.kind==='f'&&c.name==='accounts704'&&c.parent==='school_mailboxes'&&c.definition.startsWith('FOREIGN KEY (must_change_email)');
 const deferMailbox=constraints.some(mailboxEdge);
 if(deferMailbox&&columns.find(c=>c.name==='accounts704'&&c.column==='must_change_email')?.required)fail('帳號信箱關聯不符合安全還原格式');
 const pending=new Set(names),order=[];
 while(pending.size){const ready=[...pending].filter(name=>!constraints.some(c=>c.kind==='f'&&!mailboxEdge(c)&&c.name===name&&c.parent!==name&&pending.has(c.parent)));if(!ready.length)fail('目前資料表有循環關聯，不能安全還原');for(const name of ready){order.push(name);pending.delete(name);}}
 return {columns,constraints,names,order,deferMailbox,fingerprint:createHash('sha256').update(JSON.stringify({columns,constraints})).digest('hex')};
}
export async function enoughSpace(directory,bytes){const fs=await statfs(directory);if(Number(fs.bavail)*Number(fs.bsize)<bytes+256*1024**2)fail('磁碟空間不足，請先清出空間再備份或還原');}
export async function exportSnapshot({db,root,destination,password,workRoot,version}){
 requireBackupPassword(password);await mkdir(workRoot,{recursive:true,mode:0o700});const work=await mkdtemp(join(workRoot,'export-'));const client=await db.connect();let committed=false;
 try{
  await client.query('begin isolation level repeatable read');await client.query("set local lock_timeout='10s'");const schema=await catalog(client);
  await client.query('lock table '+schema.names.map(name=>'public.'+quote(name)).join(',')+' in share mode');
  const manifest={format:'704-full-backup',version:2,appVersion:version,createdAt:new Date().toISOString(),schema:schema.fingerprint,tables:[],files:[]};
  await mkdir(join(work,'tables'));let total=0;
  for(const name of schema.names){
   const target=join(work,'tables',name+'.jsonl');let rows=0;
   await client.query('declare backup_rows no scroll cursor for select row_to_json(t)::text as data from public.'+quote(name)+' t');
   const source=async function*(){if(!ephemeral.has(name)){while(true){const batch=await client.query('fetch 100 from backup_rows');if(!batch.rows.length)break;for(const row of batch.rows){if(Buffer.byteLength(row.data)>32*1024**2)fail('單筆舊資料超過備份限制，請聯絡維護人員');rows++;yield row.data+'\n';}}}};
   await pipeline(Readable.from(source()),createWriteStream(target,{flags:'wx',mode:0o600}));await client.query('close backup_rows');
   const size=(await stat(target)).size;total+=size;manifest.tables.push({name,rows,size,sha256:await fileHash(target)});
  }
  for(const item of await readdir(root,{withFileTypes:true})){
   if(item.name==='backups'||item.name.startsWith('.'))continue;
   if(!uuidKey.test(item.name)||!item.isFile())fail('附件目錄含有非標準檔案，請聯絡維護人員');
   const path=join(root,item.name),info=await lstat(path);if(!info.isFile()||info.isSymbolicLink())fail('附件目錄含有不支援的連結');
   manifest.files.push({key:item.name,size:info.size,sha256:await fileHash(path)});total+=info.size;
  }
  await validateAttachments(client,schema,manifest);
  if(total>MAX_EXPANDED)fail('完整備份超過 20 GB，請改由維護人員匯出');await enoughSpace(workRoot,total);
  const salt=randomBytes(16),iv=randomBytes(12),key=await scrypt(password,salt,32),cipher=createCipheriv('aes-256-gcm',key,iv);
  const encrypt=new Transform({transform(chunk,_encoding,done){try{done(null,cipher.update(chunk));}catch(error){done(error);}},flush(done){try{this.push(cipher.final());this.push(cipher.getAuthTag());done();}catch(error){done(error);}}});
  const pack=tar.pack(),output=createWriteStream(destination,{flags:'wx',mode:0o600});output.write(Buffer.concat([MAGIC,salt,iv]));
  const writing=pipeline(pack,createGzip(),encrypt,output);writing.catch(()=>{});
  try{
   await new Promise((resolve,reject)=>pack.entry({name:'manifest.json',mode:0o600},JSON.stringify(manifest),error=>error?reject(error):resolve()));
   for(const table of manifest.tables)await pipeline(createReadStream(join(work,'tables',table.name+'.jsonl')),pack.entry({name:'tables/'+table.name+'.jsonl',size:table.size,mode:0o600}));
   for(const file of manifest.files)await pipeline(createReadStream(join(root,file.key)),pack.entry({name:'files/'+file.key,size:file.size,mode:0o600}));
   pack.finalize();await writing;if((await stat(destination)).size>MAX_BACKUP)fail('備份超過可上傳的 8 GB 限制，請聯絡維護人員');
  }catch(error){pack.destroy(error);await writing.catch(()=>{});throw error;}
  await client.query('commit');committed=true;return manifest;
 }finally{if(!committed)await client.query('rollback').catch(()=>{});client.release();await rm(work,{recursive:true,force:true});}
}
export function checkManifest(value){
 if(value?.format!=='704-full-backup'||value.version!==2||!Array.isArray(value.tables)||!Array.isArray(value.files)||value.tables.length>300||value.files.length>100000||!/^[a-f0-9]{64}$/.test(value.schema||''))fail('不是支援的完整備份格式');
 const names=new Set();let total=0;
 for(const row of value.tables){if(!/^[a-z][a-z0-9_]{0,62}$/.test(row.name||'')||names.has(row.name)||!Number.isSafeInteger(row.rows)||row.rows<0)fail('備份資料表清單不正確');names.add(row.name);}
 names.clear();for(const row of value.files){if(!uuidKey.test(row.key||'')||names.has(row.key))fail('備份附件清單不正確');names.add(row.key);}
 for(const row of [...value.tables,...value.files]){if(!Number.isSafeInteger(row.size)||row.size<0||!/^[a-f0-9]{64}$/.test(row.sha256||''))fail('備份完整性資料不正確');total+=row.size;}
 if(total>MAX_EXPANDED)fail('解壓後資料超過 20 GB 限制');return value;
}
export async function unpackSnapshot({archive,password,directory}){
 requireBackupPassword(password);const info=await stat(archive);if(info.size<68||info.size>MAX_BACKUP)fail('備份大小不符合限制');
 const handle=await open(archive,'r');let header=Buffer.alloc(36),tag=Buffer.alloc(16);try{await handle.read(header,0,36,0);await handle.read(tag,0,16,info.size-16);}finally{await handle.close();}
 if(!header.subarray(0,8).equals(MAGIC))fail('請選擇新版 .704backup 完整備份；舊版 .json.gz 不能直接還原');
 const key=await scrypt(password,header.subarray(8,24),32),decipher=createDecipheriv('aes-256-gcm',key,header.subarray(24,36));decipher.setAuthTag(tag);
 await mkdir(directory,{mode:0o700});await mkdir(join(directory,'tables'));await mkdir(join(directory,'files'));
 let manifest,expected,expanded=0;const seen=new Set(),extract=tar.extract();
 const limit=new Transform({transform(chunk,_encoding,done){expanded+=chunk.length;done(expanded>MAX_EXPANDED+64*1024**2?Error('備份解壓大小超過限制'):null,chunk);}});
 extract.on('entry',(entry,stream,next)=>{
  (async()=>{
   if(entry.type!=='file'||seen.has(entry.name)||entry.size<0||!Number.isSafeInteger(entry.size))fail('備份含有不安全或重複項目');seen.add(entry.name);
   if(!manifest){
    if(entry.name!=='manifest.json'||entry.size>4*1024**2)fail('備份清單不正確');let parts=[],size=0;for await(const chunk of stream){size+=chunk.length;if(size>4*1024**2)fail('備份清單過大');parts.push(chunk);}
    manifest=checkManifest(JSON.parse(Buffer.concat(parts).toString('utf8')));expected=new Map([...manifest.tables.map(t=>['tables/'+t.name+'.jsonl',t]),...manifest.files.map(f=>['files/'+f.key,f])]);await enoughSpace(directory,[...expected.values()].reduce((sum,item)=>sum+item.size,0));return;
   }
   const record=expected.get(entry.name);if(!record||record.size!==entry.size)fail('備份檔案與清單不一致');
   const target=join(directory,entry.name);await pipeline(stream,createWriteStream(target,{flags:'wx',mode:0o600}));if(await fileHash(target)!==record.sha256)fail('備份檔案雜湊不符');
  })().then(()=>next(),error=>{stream.resume();extract.destroy(error);});
 });
 try{await pipeline(createReadStream(archive,{start:36,end:info.size-17}),decipher,createGunzip(),limit,extract);if(!manifest||seen.size!==expected.size+1)fail('備份檔案缺少內容');return manifest;}
 catch{await rm(directory,{recursive:true,force:true});fail('備份密碼錯誤、檔案損壞或內容不安全，尚未更改原資料');}
}
export async function importSnapshot({client,manifest,directory,fileMap=new Map(),dryRun=false}){
 const schema=await catalog(client);if(manifest.schema!==schema.fingerprint||manifest.tables.length!==schema.names.length||manifest.tables.some(t=>!schema.names.includes(t.name)))fail('備份與目前資料庫版本不相容，請先安裝備份當時的系統版本');
 await client.query('lock table '+schema.names.map(name=>'public.'+quote(name)).join(',')+' in access exclusive mode');
 const currentBackups=(await client.query('select * from system_backups704')).rows;
 for(const name of schema.names)await client.query('alter table public.'+quote(name)+' disable trigger user');
 await client.query('truncate '+schema.names.map(name=>'public.'+quote(name)).join(',')+' restart identity');
 const byName=new Map(manifest.tables.map(t=>[t.name,t]));
 for(const name of schema.order){
  const fields=schema.columns.filter(c=>c.name===name&&!c.generated).map(c=>quote(c.column));const expected=byName.get(name);let count=0,batch=[],size=0;
  const selected=fields.map(field=>schema.deferMailbox&&name==='accounts704'&&field==='"must_change_email"'?'null::uuid as "must_change_email"':field);
  const insert=async()=>{if(!batch.length)return;await client.query('insert into public.'+quote(name)+' ('+fields.join(',')+') overriding system value select '+selected.join(',')+' from jsonb_populate_recordset(null::public.'+quote(name)+',$1::jsonb)',['['+batch.join(',')+']']);batch=[];size=0;};
  for await(const line of jsonLines(join(directory,'tables',name+'.jsonl'))){
   if(!line||Buffer.byteLength(line)>32*1024**2)fail('備份資料列超過限制');if(ephemeral.has(name))fail('備份不應包含登入權杖或待寄佇列');
   batch.push(line);size+=Buffer.byteLength(line);count++;if(size>=512*1024||batch.length>=100)await insert();
  }await insert();if(count!==expected.rows)fail('備份資料筆數不符');
 }
 if(schema.deferMailbox){
  let batch=[],size=0;const apply=async()=>{if(!batch.length)return;await client.query('update accounts704 a set must_change_email=b.must_change_email from jsonb_populate_recordset(null::accounts704,$1::jsonb) b where a.id=b.id',['['+batch.join(',')+']']);batch=[];size=0;};
  for await(const line of jsonLines(join(directory,'tables','accounts704.jsonl'))){batch.push(line);size+=Buffer.byteLength(line);if(batch.length>=100||size>=512*1024)await apply();}await apply();
 }
 if(!(await client.query("select 1 from accounts704 where role='admin' and not disabled limit 1")).rowCount)fail('備份沒有可用的管理員，不能還原');
 for(const table of ['school_attachments','school_message_attachments','school_profile_files']){
  if(!schema.names.includes(table))continue;
  await validateAttachments(client,schema,manifest,table);
  if(!dryRun)for(const [oldKey,newKey] of fileMap)await client.query('update '+quote(table)+' set storage_key=$1 where storage_key=$2',[newKey,oldKey]);
 }
 for(const row of currentBackups){row.created_by=null;await client.query('insert into system_backups704 select * from jsonb_populate_record(null::system_backups704,$1::jsonb)',[JSON.stringify(row)]);}
 if(schema.names.includes('broadcast_targets'))await client.query("update broadcast_targets set status='disabled',reason='系統還原後停止舊通知',subscription=null where status='pending'");
 if(schema.names.includes('school_chat_notices'))await client.query('update school_chat_notices set handled=true');
 if(schema.names.includes('school_mail_addresses'))await client.query('update school_mail_addresses set code_hash=null,code_expires=null');
 if(schema.names.includes('system_maintenance704'))await client.query('update system_maintenance704 set enabled=true,updated_at=now() where id=1');
 if(schema.names.includes('school_notification_gate'))await client.query('update school_notification_gate set external_enabled=false,updated_at=now(),updated_by=null where id=1');
 for(const name of schema.names)await client.query('alter table public.'+quote(name)+' enable trigger user');
 for(const column of schema.columns.filter(c=>c.identity)){
  const seq=(await client.query('select pg_get_serial_sequence($1,$2) as name',['public.'+quote(column.name),column.column])).rows[0].name;
  const maximum=(await client.query('select max('+quote(column.column)+')::text as value from '+quote(column.name))).rows[0].value;
  if(seq)await client.query('alter sequence '+seq+' restart with '+(maximum===null?'1':String(BigInt(maximum)+1n)));
 }
 return {tables:manifest.tables.length,rows:manifest.tables.reduce((sum,t)=>sum+t.rows,0),files:manifest.files.length};
}
async function validateAttachments(client,schema,manifest,onlyTable){
 const files=new Map(manifest.files.map(f=>[f.key,f]));
 for(const table of onlyTable?[onlyTable]:['school_attachments','school_message_attachments','school_profile_files']){
  if(!schema.names.includes(table))continue;const fields=schema.columns.filter(c=>c.name===table).map(c=>c.column);const sizes=fields.includes('complete')&&fields.includes('declared_size');
  const rows=(await client.query('select storage_key'+(sizes?',complete,declared_size':'')+' from '+quote(table)+' where storage_key is not null')).rows;
  if(rows.some(row=>!files.has(row.storage_key)||(sizes&&row.complete&&Number(row.declared_size)!==files.get(row.storage_key).size)))fail('備份缺少附件或附件不完整，不能建立或還原完整備份');
 }
}
async function* jsonLines(path){
 let pieces=[],size=0;
 for await(const chunk of createReadStream(path)){
  let start=0;for(let i=0;i<=chunk.length;i++){
   if(i!==chunk.length&&chunk[i]!==10)continue;const part=chunk.subarray(start,i);size+=part.length;if(size>32*1024**2)fail('備份資料列超過限制');pieces.push(part);start=i+1;
   if(i<chunk.length){yield Buffer.concat(pieces,size).toString('utf8');pieces=[];size=0;}
  }
 }if(size)fail('備份資料列不完整');
}
export async function copyRestoredFiles({root,directory,manifest}){
 await enoughSpace(root,manifest.files.reduce((sum,f)=>sum+f.size,0));const map=new Map();
 try{for(const file of manifest.files){const key=crypto.randomUUID();await copyFile(join(directory,'files',file.key),join(root,key),1);map.set(file.key,key);const handle=await open(join(root,key),'r+');try{await handle.sync();}finally{await handle.close();}if(await fileHash(join(root,key))!==file.sha256)fail('附件寫入驗證失敗');}if(process.platform!=='win32'){const directory=await open(root,'r');try{await directory.sync();}finally{await directory.close();}}return map;}
 catch(error){for(const key of map.values())await rm(join(root,key),{force:true});throw error;}
}
