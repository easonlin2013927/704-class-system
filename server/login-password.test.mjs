import test from 'node:test';
import assert from 'node:assert/strict';
import {createLoginPasswordCheck} from './login-password.mjs';
import {hash} from './password.mjs';

test('missing and existing accounts both perform one password verification',async()=>{
 const calls=[],check=createLoginPasswordCheck({dummyHash:Promise.resolve('dummy-hash'),verifyPassword:async(password,stored)=>{calls.push({password,stored});return stored==='known-hash';}});
 assert.equal(await check('input',undefined),false);assert.equal(await check('input','known-hash'),true);
 assert.deepEqual(calls,[{password:'input',stored:'dummy-hash'},{password:'input',stored:'known-hash'}]);
});
test('a dummy verification match can never authenticate a missing account',async()=>{
 const check=createLoginPasswordCheck({dummyHash:'dummy',verifyPassword:async()=>true});
 for(const stored of [undefined,null,'',false])assert.equal(await check('input',stored),false);
});
test('real password checks preserve valid logins and reject wrong or absent accounts',async()=>{
 const check=createLoginPasswordCheck(),stored=await hash('fixture-password');
 assert.equal(await check('fixture-password',stored),true);assert.equal(await check('wrong-password',stored),false);assert.equal(await check('fixture-password',undefined),false);
});
