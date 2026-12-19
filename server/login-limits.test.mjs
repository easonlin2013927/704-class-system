import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {limitLogin,completeLogin,loginSource} from './login-limits.mjs';

test('login limits survive callers, isolate sources, and expire',async()=>{
  const db=new PGlite();
  try{
    await db.exec("create table account_email_limits704(key text primary key,window_start timestamptz default now(),attempts integer default 1)");
    for(let count=0;count<8;count++)await limitLogin(db,'teacher','192.0.2.1');
    await assert.rejects(limitLogin(db,'teacher','192.0.2.1'),{status:429});
    await limitLogin(db,'teacher','192.0.2.2');
    await db.exec("update account_email_limits704 set window_start=now()-interval '16 minutes'");
    await limitLogin(db,'teacher','192.0.2.1');
    assert.equal((await db.query('select max(attempts) as total from account_email_limits704')).rows[0].total,1);
    for(let count=0;count<239;count++)await limitLogin(db,'different-'+count,'192.0.2.1');
    await assert.rejects(limitLogin(db,'another','192.0.2.1'),{status:429});
  }finally{await db.close();}
});

test('successful distinct accounts on a shared school IP do not consume failure allowance',async()=>{
 const db=new PGlite();try{
  await db.exec("create table account_email_limits704(key text primary key,window_start timestamptz default now(),attempts integer default 1)");
  for(let round=0;round<3;round++)for(let account=0;account<44;account++){
   await limitLogin(db,'student-'+account,'192.0.2.44');await completeLogin(db,'student-'+account,'192.0.2.44');
  }
  assert.equal((await db.query('select max(attempts) as count from account_email_limits704')).rows[0].count,0);
  for(let i=0;i<8;i++)await limitLogin(db,'target','192.0.2.44');
  await assert.rejects(limitLogin(db,'target','192.0.2.44'),{status:429});
 }finally{await db.close();}
});

test('source accepts an IP address and ignores malformed forwarded values',()=>{
  assert.equal(loginSource({headers:{'cf-connecting-ip':'2001:db8::1'}}),'2001:db8::1');
  assert.equal(loginSource({headers:{'cf-connecting-ip':'invalid'},socket:{remoteAddress:'127.0.0.1'}}),'127.0.0.1');
});
