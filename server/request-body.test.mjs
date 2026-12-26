import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {readJsonBody} from './request-body.mjs';

test('JSON decoding retains multibyte text split across transport chunks',async()=>{
 const data=Buffer.from(JSON.stringify({message:'測試中文 🛡️'}));
 const chunks=Array.from(data,byte=>Buffer.from([byte]));
 assert.deepEqual(await readJsonBody(Readable.from(chunks)),{message:'測試中文 🛡️'});
});
test('malformed and empty JSON bodies remain client errors',async()=>{
 await assert.rejects(readJsonBody(Readable.from(['{"broken":'])),{status:400});
 await assert.rejects(readJsonBody(Readable.from([])),{status:400});
});
test('the byte ceiling is enforced across chunks and allows the exact boundary',async()=>{
 const input=Buffer.from(JSON.stringify({message:'中文'}));
 assert.deepEqual(await readJsonBody(Readable.from([input]),{maxBytes:input.length}),{message:'中文'});
 await assert.rejects(readJsonBody(Readable.from([input.subarray(0,5),input.subarray(5)]),{maxBytes:input.length-1}),{status:413});
});
