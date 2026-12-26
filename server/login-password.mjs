import {randomBytes} from 'node:crypto';
import {hash,verify} from './password.mjs';

// Unknown accounts must use the same bounded password-work queue as real ones.
// A match against the process-local dummy hash can never grant authentication.
export function createLoginPasswordCheck({verifyPassword=verify,dummyHash=hash(randomBytes(32).toString('hex'))}={}){
 const ready=Promise.resolve(dummyHash);
 return async(password,stored)=>{
  const exists=typeof stored==='string'&&stored.length>0;
  const matches=await verifyPassword(password,exists?stored:await ready);
  return exists&&matches===true;
 };
}
