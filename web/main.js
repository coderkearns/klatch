import { render, html } from './app/ui/h.js';
import { platform } from './platform/index.js';
import plugins from './plugins/index.js';
import * as state from './app/state.js';
import { initPlugins } from './app/plugins.js';
import { apiProxy, configureServices, services } from './app/services.js';
import { Login, App } from './app/ui/app.js';
import { startNotifications } from './app/notifications.js';

const root = document.getElementById('app');
const toast = (text, { kind = 'info' } = {}) => {
  const id = crypto.randomUUID();
  state.toasts.value = [...state.toasts.value, { id, text, kind }];
  setTimeout(() => { state.toasts.value = state.toasts.value.filter((item) => item.id !== id); }, 4200);
};
services.toast = toast;
const context = { api: apiProxy, state, services, platform, events: services.events, toast };
configureServices(context);

async function loadSettings() {
  const stored = await platform.storage.get('klatch.settings.v1');
  if (stored && typeof stored === 'object') state.settings.value = { ...state.settings.value, ...stored, plugins: stored.plugins || {} };
  document.documentElement.style.setProperty('--k-text-scale', state.settings.value.textScale || 1);
}
await loadSettings();
startNotifications({ platform, events: services.events, services });

let handoffToken = null;
if (platform.kind === 'web') {
  const params = new URLSearchParams(location.search);
  const token = params.get('access_token');
  if (token) {
    await platform.token.set(token);
    history.replaceState(null, '', location.pathname);
    if (/iPhone|iPad/.test(navigator.userAgent) && navigator.standalone === false) handoffToken = token;
  }
  if (!sessionStorage.getItem('klatch.demo') && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
}

initPlugins(plugins, context);
let handoff = handoffToken;
function AppRoot() {
  const activeSession = state.session.value;
  if (!activeSession) return html`<${Login} platform=${platform} onToken=${async (token) => { await platform.token.set(token); await services.bootstrap(token); }} onDemo=${async () => { if (platform.kind === 'web') sessionStorage.setItem('klatch.demo', '1'); await services.bootstrap('demo-token', { demo: true }); }} />`;
  return html`<${App} platform=${platform} tokenHandoff=${handoff} clearHandoff=${() => { handoff = null; render(html`<${AppRoot}/>`, root); }} />`;
}
render(html`<${AppRoot}/>`, root);

const demoRequested = platform.kind === 'web' && sessionStorage.getItem('klatch.demo') === '1';
const savedToken = await platform.token.get();
if (savedToken || demoRequested) {
  try {
    await services.bootstrap(savedToken || 'demo-token', { demo: demoRequested });
  } catch (error) { toast(error.message, { kind: 'error' }); }
}

platform.onAuthToken(async (token) => {
  await platform.token.set(token);
  await services.bootstrap(token);
});
if (platform.kind === 'desktop') {
  window.tiny.api.on('menu', ({ id }) => {
    if (id === 'settings') window.dispatchEvent(new CustomEvent('klatch:settings'));
    if (id === 'signout') services.signOut();
    if (id === 'scheduled-open') services.events.emit('scheduler:open', {});
  });
}
window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.session.value) { services.syncPresence(); services.resync(); } });
window.addEventListener('online', () => { if (state.session.value) services.resync(); });
