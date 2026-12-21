import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {resolve} from 'node:path';

test('HTML preloads eager modules early without downloading optional settings or provider SDK',async()=>{
 const html=await readFile('dist/index.html','utf8'),worker=await readFile('dist/service-worker.js','utf8');
 const context={self:{addEventListener(){}}};runInNewContext(worker+';globalThis.shell=APP_SHELL;',context);
 const preloads=[...html.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(match=>match[1]);
 const eager=context.shell.filter(path=>path.startsWith('./assets/')&&path.endsWith('.js'));
 assert.deepEqual([...preloads].sort(),[...eager].sort());
 assert.ok(html.indexOf('rel="modulepreload"')<html.indexOf('<script>'));
 assert.doesNotMatch(preloads.join(' '),/settings-features|login-features|firebase-sdk|\.\/src\//);
 assert.match(html,/rel="preconnect" href="https:\/\/704-announcement-api/);
});

test('built worker version matches the release and every install asset exists',async()=>{
 const pkg=JSON.parse(await readFile('package.json','utf8')),source=await readFile('dist/service-worker.js','utf8');
 const context={self:{addEventListener(){}}};runInNewContext(source+';globalThis.release=APP_VERSION;globalThis.shell=APP_SHELL;',context);
 assert.equal(context.release,pkg.version);assert.doesNotMatch(source,/__BUILD_VERSION__/);
 assert.ok(context.shell.includes(`./assets/app-${pkg.version}.js`));
 assert.ok(context.shell.includes(`./assets/app-${pkg.version}.css`));
 for(const item of context.shell)await access(item.endsWith('/')?resolve('dist',item,'index.html'):resolve('dist',item));
});
test('built entries have matching manifests, installed titles and service-worker routes',async()=>{
 const identities=new Set(),worker=await readFile('dist/service-worker.js','utf8');
 for(const role of ['student','teacher','assistant','admin']){
  const html=await readFile(`dist/${role}/index.html`,'utf8');
  const manifest=JSON.parse(await readFile(`dist/src/${role}.webmanifest`,'utf8'));
  assert.ok(html.includes('<base href="../" />'));
  assert.ok(html.includes(`rel="manifest" href="./src/${role}.webmanifest"`));
  assert.ok(html.includes(`name="apple-mobile-web-app-title" content="${manifest.name}"`));
  assert.equal(manifest.short_name,manifest.name);
  assert.ok(worker.includes(`'./${role}/'`));assert.ok(worker.includes(`'./src/${role}.webmanifest'`));
  identities.add(manifest.id);
 }
 assert.equal(identities.size,4);
 assert.match(worker,/student\|teacher\|assistant\|admin/);
});
