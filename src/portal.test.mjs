import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {portalRole,portals,portalAcceptsRole} from './portal.js';
import {portalAcceptsRole as serverAcceptsRole} from '../server/login-portals.mjs';
test('password login and remembered sessions share the same four-role portal matrix',async()=>{
 for(const portal of ['student','teacher','assistant','admin'])for(const role of ['student','teacher','assistant','admin']){
  const expected=portal===role||portal==='teacher'&&role==='assistant';
  assert.equal(portalAcceptsRole(portal,role),expected);assert.equal(serverAcceptsRole(portal,role),expected);
 }
 assert.equal(portalAcceptsRole('unknown','unknown'),false);
 const server=await readFile('server/index.mjs','utf8'),main=await readFile('src/main.js','utf8');
 assert.match(server,/if \(!portalAcceptsRole\(data.portal,account.role\)\)/);
 assert.match(main,/!portalAcceptsRole\(role,profile.role\)/);
 assert.match(main,/!portalAcceptsRole\(activeRole,profile.role\)/);
});
test('four portal routes and full metadata',()=>{
 for(const role of ['student','teacher','assistant','admin']){
  assert.equal(portalRole(`#/${role}/login`,'/',''),role);
  assert.equal(portalRole('','/',`?app=${role}`),role);
  assert.equal(portalRole('',`/704-class-system/${role}/`,''),role);
  for(const field of ['label','title','description','eyebrow'])assert.ok(portals[role][field],`${role}.${field}`);
 }
});
test('stable identities and full installed app names',async()=>{
 for(const [role,label] of Object.entries({student:'\u5b78\u751f',teacher:'\u6559\u5e2b',assistant:'\u5c0f\u8001\u5e2b',admin:'\u7ba1\u7406\u54e1'})){
  const manifest=JSON.parse(await readFile(`src/${role}.webmanifest`,'utf8'));
  assert.equal(manifest.name,`704班級系統｜${label}`);assert.equal(manifest.short_name,manifest.name);
  assert.equal(manifest.id,`../?app=${role}`);assert.equal(manifest.start_url,`../?app=${role}#/${role}/login`);
  const html=await readFile(`${role}/index.html`,'utf8');
  assert.match(html,new RegExp(`${role}\\.webmanifest`));assert.ok(html.includes('apple-mobile-web-app-title'));
 }
});
