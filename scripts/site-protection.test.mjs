import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,access} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {parseHTML} from 'linkedom';

async function files(root){const result=[];for(const entry of await readdir(root,{withFileTypes:true})){const path=resolve(root,entry.name);if(entry.isDirectory())result.push(...await files(path));else result.push(path);}return result;}

test('release artifacts omit unbundled application code, tests, source maps and private directories',async()=>{
 const publicFiles=await files('dist'),sourceFiles=await files('dist/src');
 assert.ok(sourceFiles.length>0);
 for(const file of sourceFiles)assert.match(file,/\.(?:svg|png|webmanifest|css)$/i,'unexpected source publication: '+file);
 assert.deepEqual(sourceFiles.filter(file=>file.endsWith('.css')).map(file=>file.split(/[\\/]/).at(-1)),['public-pages.css']);
 for(const file of publicFiles){assert.doesNotMatch(file,/(?:\.test\.[cm]?js|\.map|[\\/]\.env(?:\.|$)|[\\/](?:server|scripts|node_modules|\.git)[\\/])/i);}
});

test('every portal and public page declares indexing preferences and retains local runtime assets',async()=>{
 for(const page of ['index.html','student/index.html','teacher/index.html','assistant/index.html','admin/index.html','about/index.html','privacy/index.html','terms/index.html','auth-action/index.html','404.html']){
  const html=await readFile('dist/'+page,'utf8'),{document}=parseHTML(html);
  assert.match(document.querySelector('meta[name="robots"]')?.content||'',/noindex/);
  assert.match(document.querySelector('meta[name="robots"]')?.content||'',/nofollow/);
  assert.equal(document.querySelectorAll('meta[name="robots"]').length,1,page);
  const base=new URL(document.querySelector('base')?.getAttribute('href')||'.','https://site.test/'+page);
  for(const node of document.querySelectorAll('script[src],link[href],img[src]')){
   const ref=node.getAttribute('src')||node.getAttribute('href'),url=new URL(ref,base);
   if(url.origin!=='https://site.test')continue;
   await access(resolve('dist','.'+url.pathname));
  }
 }
 for(const role of ['student','teacher','assistant','admin']){
  const file='dist/src/'+role+'.webmanifest',manifest=JSON.parse(await readFile(file,'utf8'));
  for(const icon of manifest.icons)await access(resolve(dirname(file),icon.src.split('?')[0]));
 }
});

test('proprietary notice is published alongside preserved third-party licenses and linked from terms',async()=>{
 const license=await readFile('LICENSE','utf8');assert.equal(await readFile('dist/LICENSE.txt','utf8'),license);
 const notice=await readFile('NOTICE','utf8');assert.equal(await readFile('dist/NOTICE.txt','utf8'),notice);
 const terms=await readFile('dist/terms/index.html','utf8');assert.match(terms,/\.\.\/LICENSE\.txt/);assert.match(terms,/\.\.\/NOTICE\.txt/);
 for(const name of ['DOMPurify-LICENSE','Firebase-LICENSE.txt','GitHub-Octicons-LICENSE.txt'])await access('dist/vendor/'+name);
 const pkg=JSON.parse(await readFile('package.json','utf8'));assert.equal(pkg.license,'UNLICENSED');
 for(const file of [`app-${pkg.version}.js`,`auth-action-${pkg.version}.js`,`app-${pkg.version}.css`])assert.match(await readFile('dist/assets/'+file,'utf8'),/704 Class System.*All rights reserved/);
});
