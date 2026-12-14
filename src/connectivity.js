import {errorCard,errorSvg,systemErrors} from './system-errors.js';
import {bindErrorReport} from './error-report-client.js';
const CHECK_INTERVAL_MS = 30000;
const CHECK_TIMEOUT_MS = 4000;
const INITIAL_CHECK_DELAY_MS = 1800;

let checkSequence = 0;
let checking = false;
let hasConfirmedOnline = false;

function createOfflineScreen(version) {
  const screen = document.createElement('dialog');
  screen.id = 'offline-screen';
  screen.className = 'offline-screen system-error-screen';
  screen.hidden = true;
  screen.setAttribute('role', 'alert');
  screen.setAttribute('aria-live', 'assertive');
  screen.setAttribute('aria-labelledby','offline-title');
  screen.addEventListener('cancel',event=>event.preventDefault());
  screen.innerHTML = errorCard('SYS-NET-001',{version}).replaceAll('system-error-retry-status','offline-status-text').replaceAll('system-error-retry','offline-retry').replaceAll('system-error-title','offline-title').replaceAll('id="system-error-report','id="offline-report');
  screen.errorReporting=bindErrorReport(screen);
  document.body.append(screen);
  return screen;
}

function applyConnectivityState(online, screen,code='SYS-NET-001') {
  const app = document.querySelector('#app');
  const wasOffline = document.body.classList.contains('is-offline');
  document.body.classList.toggle('is-offline', !online);
  document.documentElement.dataset.connectivity = online ? 'online' : 'offline';
  screen.hidden = online;
  if(online)screen.close?.();else if(!screen.open)screen.showModal?.();
  if (app) {
    app.inert = !online || document.body.classList.contains('is-system-error');
    app.setAttribute('aria-hidden', String(app.inert));
  }
  if(!online){
    const item=systemErrors[code];
    screen.querySelector('#offline-title').textContent=item.title;
    screen.querySelector('.maintenance-description').textContent=item.message;
    screen.querySelector('.maintenance-icon').innerHTML=errorSvg(item.icon);
    screen.querySelector('.system-error-details strong').textContent=code;
    if(!wasOffline){const time=new Date().toISOString();screen.querySelector('time').textContent=time;screen.errorReporting?.reset({code,time});screen.querySelector('#offline-retry').focus();}
  }
}

async function probeConnection(screen) {
  if (checking) return;
  if (!navigator.onLine) {
    applyConnectivityState(false, screen);
    return;
  }

  checking = true;
  const currentCheck = ++checkSequence;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  const status = screen.querySelector('#offline-status-text');
  const button = screen.querySelector('#offline-retry');
  if (!screen.hidden) status.textContent = '正在重新檢查連線…';
  button.disabled = true;

  try {
    const checkUrl = new URL('./index.html', document.baseURI);
    checkUrl.searchParams.set('connectivity', String(Date.now()));
    const response = await fetch(checkUrl, {
      method: 'HEAD',
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!response.ok) throw Object.assign(new Error('Connectivity check failed'),{supportCode:'SYS-NET-010'});
    if (currentCheck === checkSequence) {
      const needsRecoveryReload = document.body.classList.contains('is-offline') && !hasConfirmedOnline;
      hasConfirmedOnline = true;
      if (needsRecoveryReload) location.reload();
      else applyConnectivityState(true, screen);
    }
  } catch(error) {
    if (currentCheck === checkSequence) {
      applyConnectivityState(false, screen,!navigator.onLine?'SYS-NET-001':error.supportCode||(controller.signal.aborted?'SYS-NET-012':'SYS-NET-011'));
      status.textContent = '仍然無法連線，系統會自動繼續嘗試。';
    }
  } finally {
    clearTimeout(timeout);
    checking = false;
    button.disabled = false;
  }
}

export function initConnectivityGuard(version='') {
  const screen = createOfflineScreen(version);
  const verify = () => probeConnection(screen);

  screen.querySelector('#offline-retry').addEventListener('click', verify);
  window.addEventListener('offline', () => applyConnectivityState(false, screen));
  window.addEventListener('online', verify);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verify();
  });

  if (!navigator.onLine) applyConnectivityState(false, screen);
  else setTimeout(verify, INITIAL_CHECK_DELAY_MS);
  setInterval(verify, CHECK_INTERVAL_MS);
}
