const APP_VERSION = '0.49.0';
const CACHE_NAME = `704-class-system-${APP_VERSION}`;
/* SYSTEM_FALLBACK_START */
const SYSTEM_FALLBACK_HTML='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>系統暫時無法使用</title><h1>目前無法開啟系統</h1><p>錯誤代碼 SYS-WEB-003</p><button onclick="location.reload()">重新載入</button></html>';
/* SYSTEM_FALLBACK_END */
function systemFallback(){return new Response(SYSTEM_FALLBACK_HTML,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
const APP_SHELL = [
  './',
  './index.html',
  './student/',
  './teacher/',
  './assistant/',
  './admin/',
  './assets/app-0.49.0.css',
  './assets/app-0.49.0.js',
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
    await Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const actionUrl=new URL(request.url);
  // One-time email action pages must never fall back to the cached login shell.
  if(actionUrl.origin===self.location.origin&&/\/auth-action(?:\/|$)/.test(actionUrl.pathname)){
    event.respondWith(fetch(request,{cache:'no-store'}).then(response=>response.ok?response:systemFallback()).catch(systemFallback));
    return;
  }

  if (request.mode === 'navigate') {
    const url = new URL(request.url);
    const entryMatch = url.pathname.match(/\/(student|teacher|assistant|admin)\/?$/);
    const entry = entryMatch ? `./${entryMatch[1]}/` : './index.html';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const network = fetch(request, { cache: 'no-store', signal: controller.signal }).then(async response => {
      if(!response.ok)throw new Error('Shell unavailable');
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(entry, response.clone());
      }
      return response;
    }).finally(() => clearTimeout(timeout));
    event.waitUntil(network.then(() => undefined).catch(() => undefined));
    event.respondWith((async () => {
      const cached = await caches.match(entry, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await network;
      } catch {
        return await caches.match('./index.html', { ignoreSearch: true })||systemFallback();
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

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch {}
  event.waitUntil(self.registration.showNotification(data.title || '704班級系統', {
    body: data.body || '你有一則新的班級通知',
    icon: './src/icon-192.png',
    badge: './src/icon-192.png',
    data: { url: data.url || './', version: APP_VERSION }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL(event.notification.data?.url || './', self.location.href).href));
});
