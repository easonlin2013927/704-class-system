import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {uploadLimitsSchema} from './upload-limits.mjs';

test('all upload types share reserved bytes and rate limits',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create table school_attachments(owner_id uuid,declared_size bigint,bytes bytea,created_at timestamptz default now());
   create table school_message_attachments(owner_id uuid,declared_size bigint,bytes bytea,created_at timestamptz default now());
   create table school_profile_files(account_id uuid,declared_size bigint,created_at timestamptz default now());
  `);
  await db.exec(uploadLimitsSchema);
  await db.exec(uploadLimitsSchema);
  const owner='00000000-0000-4000-8000-000000000001';
  await db.query('insert into school_attachments(owner_id,declared_size) values($1,2147483640)',[owner]);
  await assert.rejects(db.query('insert into school_profile_files(account_id,declared_size) values($1,9)',[owner]),/配額/);
  await db.exec('delete from school_attachments');
  for(let index=0;index<20;index++)await db.query('insert into school_message_attachments(owner_id,declared_size) values($1,1)',[owner]);
  await assert.rejects(db.query('insert into school_profile_files(account_id,declared_size) values($1,1)',[owner]),/次數/);
  assert.equal((await db.query('select count(*)::int n from school_profile_files')).rows[0].n,0);
 }finally{await db.close();}
});
