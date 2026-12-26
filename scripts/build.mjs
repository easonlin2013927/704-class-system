import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { resolve } from "node:path";
import {errorDocument} from '../src/system-errors.js';
import {eagerAssets} from './startup-assets.mjs';
import {publicSourceAssets,copyrightBanner,protectPublishedHtml} from './site-publish-policy.mjs';

const packageData = JSON.parse(await readFile("package.json", "utf8"));
const version = packageData.version;
const assetBase = `app-${version}`;
const styles = [
  "styles.css",
  "themes.css",
  "school.css",
  "redesign.css",
  "theme-expansion.css",
  "responsive.css",
  "login-layout.css",
  "v025.css",
  "resend-system.css",
  "board-honors.css",
  "offline.css",
  "uiverse-system.css",
  "feedback.css",
  "otp.css",
  "video-interactions.css",
  "sidebar-nav.css",
  "navigation-motion.css",
  "liquid-glass.css",
  "settings-categories.css",
];

await rm("dist", { recursive: true, force: true });
await mkdir("dist/src", { recursive: true });
await mkdir("dist/assets", { recursive: true });
await mkdir("dist/downloads", { recursive: true });
await mkdir("dist/vendor", { recursive: true });
await cp("node_modules/dompurify/dist/purify.es.mjs", "dist/vendor/dompurify.js");
await cp("node_modules/dompurify/LICENSE", "dist/vendor/DOMPurify-LICENSE");
await cp('docs/Firebase-LICENSE.txt','dist/vendor/Firebase-LICENSE.txt');
await cp('docs/GitHub-Octicons-LICENSE.txt','dist/vendor/GitHub-Octicons-LICENSE.txt');
await cp('LICENSE','dist/LICENSE.txt');
await cp('NOTICE','dist/NOTICE.txt');

const appBuild=await build({
  entryPoints: {[assetBase]:resolve("src/main.js")},
  bundle: true,
  format: "esm",
  splitting:true,
  metafile:true,
  chunkNames:'chunk-[name]-[hash]',
  minify: true,
  target: ["es2022"],
  legalComments: "linked",
  sourcemap: false,
  banner: {js:copyrightBanner},
  define: {__APP_VERSION__:JSON.stringify(version)},
  outdir: resolve('dist/assets'),
});
const eager=eagerAssets(appBuild.metafile.outputs,`dist/assets/${assetBase}.js`);

await build({entryPoints:[resolve('src/auth-action.js')],bundle:true,format:'esm',minify:true,target:['es2022'],legalComments:'linked',sourcemap:false,banner:{js:copyrightBanner},outfile:resolve(`dist/assets/auth-action-${version}.js`)});
await build({stdin:{contents:['auth-action.css','uiverse-system.css','feedback.css'].map(file=>`@import "./src/${file}";`).join('\n'),resolveDir:resolve('.'),loader:'css'},bundle:true,minify:true,sourcemap:false,loader:{'.svg':'dataurl'},banner:{css:copyrightBanner},outfile:resolve(`dist/assets/auth-action-${version}.css`)});

await build({
  stdin: {
    contents: styles.map(file => `@import "./src/${file}";`).join("\n"),
    resolveDir: resolve("."),
    loader: "css",
  },
  bundle: true,
  minify: true,
  legalComments: "none",
  sourcemap: false,
  banner: {css:copyrightBanner},
  loader: { ".svg": "dataurl" },
  outfile: resolve(`dist/assets/${assetBase}.css`),
});

const cssPath = `dist/assets/${assetBase}.css`;
const bundledCss = await readFile(cssPath, "utf8");
await writeFile(
  cssPath,
  bundledCss.replace(/@import\s*(?:url\()?['"]https:\/\/fonts\.googleapis\.com\/[^'"]+['"]\)?;/g, ""),
);

let html = await readFile("index.html", "utf8");
html=html.replace('<!-- APP_MODULE_PRELOADS -->',eager.map(path=>`<link rel="modulepreload" href="./${path.replace(/^dist\//,'')}" />`).join('\n    '));
const bootGuard=await build({entryPoints:[resolve('src/boot-guard.js')],bundle:true,format:'iife',minify:true,target:['es2022'],write:false,define:{__APP_VERSION__:JSON.stringify(version)}});
html=html.replace('<!-- SYSTEM_BOOT_GUARD -->',`<script>${bootGuard.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>`);
html = html
  .replace(/^\s*<link rel="modulepreload"[^>]+href="\.\/src\/[^>]+>\s*$/gm, "")
  .replace(/^\s*<link rel="stylesheet"[^>]+>\s*$/gm, "")
  .replace(
    /(<link rel="apple-touch-icon"[^>]+>)/,
    `$1\n    <link rel="stylesheet" href="./assets/${assetBase}.css" />`,
  )
  .replace(
    /<script type="module" src="\.\/src\/main\.js\?v=[^"]+"><\/script>/,
    `<script type="module" src="./assets/${assetBase}.js"></script>`,
  );

html=protectPublishedHtml(html);
await writeFile("dist/index.html", html);
await writeFile('dist/404.html',protectPublishedHtml(errorDocument('SYS-WEB-011',{version})));
const entryChunks=new Set(eager.filter(path=>path!==`dist/assets/${assetBase}.js`));
const serviceWorker=(await readFile('service-worker.js','utf8')).replaceAll('__BUILD_VERSION__',version).replace('/* BUILD_ENTRY_CHUNKS */',[...entryChunks].map(file=>JSON.stringify('./'+file.replace(/^dist\//,''))+',').join('\n')).replace(/\/\* SYSTEM_FALLBACK_START \*\/[\s\S]*?\/\* SYSTEM_FALLBACK_END \*\//,`const SYSTEM_FALLBACK_HTML=${JSON.stringify(errorDocument('SYS-WEB-009',{version}))};const SYSTEM_FALLBACK_HTTP_HTML=${JSON.stringify(errorDocument('SYS-WEB-008',{version}))};const SYSTEM_FALLBACK_AUTH_HTML=${JSON.stringify(errorDocument('SYS-WEB-010',{version}))};`);
await writeFile('dist/service-worker.js',serviceWorker);
for(const asset of publicSourceAssets)await cp(`src/${asset}`,`dist/src/${asset}`);
for(const page of ['about','privacy','terms']){
 await mkdir(`dist/${page}`,{recursive:true});
 await writeFile(`dist/${page}/index.html`,protectPublishedHtml(await readFile(`${page}/index.html`,'utf8')));
}
await mkdir('dist/auth-action',{recursive:true});
const actionHtml=(await readFile('auth-action/index.html','utf8')).replace('../src/auth-action.js',`../assets/auth-action-${version}.js`).replace(/\s*<link rel="stylesheet"[^>]+>/g,'').replace('</head>',`<link rel="stylesheet" href="../assets/auth-action-${version}.css">\n</head>`);
await writeFile('dist/auth-action/index.html',protectPublishedHtml(actionHtml));
await cp("docs/presentations/704-class-system-role-guide.pptx", "dist/downloads/704-class-system-role-guide.pptx");

const portals = {
  student: "學生端安裝｜704班級系統",
  teacher: "教師端安裝｜704班級系統",
  assistant: "小老師端安裝｜704班級系統",
  admin: "管理員登入｜704班級系統",
};
for (const [role, title] of Object.entries(portals)) {
  const portalHtml = html
    .replace("<head>", `<head>\n    <base href="../" />\n    <link rel="manifest" href="./src/${role}.webmanifest" />\n    <meta name="apple-mobile-web-app-title" content="${JSON.parse(await readFile(`src/${role}.webmanifest`, 'utf8')).name}" />`)
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  await mkdir(`dist/${role}`, { recursive: true });
  await writeFile(`dist/${role}/index.html`, portalHtml);
}
console.log("Static site built in dist/");
