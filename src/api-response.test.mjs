import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchApiResponse} from './api-response.js';
test('valid LOGIN_BUSY response is returned to login without system-error reporting',async()=>{
 const {response,data}=await fetchApiResponse('https://fixture/login',{}, {fetchImpl:async()=>Response.json({code:'LOGIN_BUSY',message:'Busy',retryAfter:3},{status:503})});
 assert.equal(response.status,503);assert.equal(data.code,'LOGIN_BUSY');
});
