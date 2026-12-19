const APP_VERSION = '__BUILD_VERSION__';
const CACHE_NAME = `704-class-system-${APP_VERSION}`;
/* SYSTEM_FALLBACK_START */
const SYSTEM_FALLBACK_HTML='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>系統暫時無法使用</title><h1>目前無法開啟系統</h1><p>錯誤代碼 SYS-WEB-009</p><button onclick="location.reload()">重新載入</button></html>';
const SYSTEM_FALLBACK_HTTP_HTML=SYSTEM_FALLBACK_HTML.replace('SYS-WEB-009','SYS-WEB-008');
const SYSTEM_FALLBACK_AUTH_HTML=SYSTEM_FALLBACK_HTML.replace('SYS-WEB-009','SYS-WEB-010');
/* SYSTEM_FALLBACK_END */
function systemFallback(kind='network'){return new Response(kind==='http'?SYSTEM_FALLBACK_HTTP_HTML:kind==='auth'?SYSTEM_FALLBACK_AUTH_HTML:SYSTEM_FALLBACK_HTML,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
const APP_SHELL = [
  /* BUILD_ENTRY_CHUNKS */
  './',
  './index.html',
  './student/',
  './teacher/',
  './assistant/',
  './admin/',
  './assets/app-__BUILD_VERSION__.css',
  './assets/app-__BUILD_VERSION__.js',
  './src/logo.svg',
  './src/icon-192.png',
  './src/icon-512.png',
  './src/student.webmanifest',
  './src/teacher.webmanifest',
  './src/assistant.webmanifest',
  './src/admin.webmanifest',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('704-class-system-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    try {
      const subscription=await self.registration.pushManager?.getSubscription();
      if(subscription)await subscription.unsubscribe();
      for(const notification of await self.registration.getNotifications?.()||[])notification.close();
    } catch {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const actionUrl=new URL(request.url);
  // One-time email action pages must never fall back to the cached login shell.
  if(actionUrl.origin===self.location.origin&&/\/auth-action(?:\/|$)/.test(actionUrl.pathname)){
    event.respondWith(fetch(request,{cache:'no-store'}).then(response=>response.ok?response:systemFallback('auth')).catch(()=>systemFallback('auth')));
    return;
  }

  if (request.mode === 'navigate') {
    const url = new URL(request.url);
    const entryMatch = url.pathname.match(/\/(student|teacher|assistant|admin)\/?$/);
    const entry = entryMatch ? `./${entryMatch[1]}/` : './index.html';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const network = fetch(request, { cache: 'no-store', signal: controller.signal }).then(async response => {
      if(!response.ok)throw Object.assign(new Error('Shell unavailable'),{code:'HTTP'});
      if (response.ok) {
        try { const cache = await caches.open(CACHE_NAME); await cache.put(entry, response.clone()); } catch {}
      }
      return response;
    }).finally(() => clearTimeout(timeout));
    event.waitUntil(network.then(() => undefined).catch(() => undefined));
    event.respondWith((async () => {
      try {
        return await network;
      } catch(error) {
        return await caches.match(entry, { ignoreSearch: true })||await caches.match('./index.html', { ignoreSearch: true })||systemFallback(error.code==='HTTP'?'http':'network');
      }
    })());
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  })());
});
