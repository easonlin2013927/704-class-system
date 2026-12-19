import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('load driver refuses production and missing fixture configuration',()=>{
 for(const env of [{},{PERF_ISOLATED_FIXTURE:'1',PGHOST:'production',PGDATABASE:'class704',PERF_API_URL:'https://704-announcement-api.easonlin2013927.workers.dev'}]){
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./login-load-test.mjs',import.meta.url))],{env:{...process.env,PERF_WORK:process.cwd(),PERF_PREPARE:'0',...env},encoding:'utf8'});
  assert.notEqual(result.status,0);assert.match(result.stderr,/ISOLATED_FIXTURE_REQUIRED/);
 }
});
