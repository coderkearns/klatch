import { createScheduler } from './scheduler.js';
import { CONFIG } from '../../web/config.js';
const scheduler = createScheduler();
let appRef;
let jobs = [];
export const api = Object.fromEntries(
  Object.entries(scheduler.api).map(([name, handler]) => [
    name,
    async (params, app, meta) => {
      const result = await handler(params, app, meta);
      if (Array.isArray(result)) {
        jobs = result;
        updateTray();
      }
      return result;
    },
  ]),
);
function updateTray() {
  if (!appRef) return;
  const pending = jobs.filter((job) => job.status === 'pending' || job.status === 'sending').length;
  const os = appRef.system.os();
  appRef.tray.set({
    ...(os === 'macos' ? { icon: 'sf:bubble.left.and.bubble.right.fill' } : {}),
    ...(os === 'windows' ? { icon: 'emoji:💬' } : {}),
    tooltip: 'Klatch',
    menu: [
      { id: 'show', label: 'Show Klatch' },
      { id: 'scheduled', label: `Scheduled: ${pending} pending`, enabled: false },
      { type: 'separator' },
      { id: 'quit', label: 'Quit Klatch' },
    ],
  });
}

export function init(app) {
  appRef = app;
  const push = app.push.bind(app);
  app.push = (event, data) => {
    if (event === 'schedule:changed' && Array.isArray(data)) {
      jobs = data;
      updateTray();
    }
    push(event, data);
  };
  app.win.setHideOnClose(true);
  app.menu.set([
    { title: 'Klatch', items: [
      { id: 'settings', label: 'Settings…', key: ',' },
      { id: 'scheduled-open', label: 'Scheduled Messages' },
      { type: 'separator' },
      { id: 'signout', label: 'Sign Out' },
    ] },
    { role: 'edit', items: [{ role: 'standard' }] },
  ]);
  updateTray();
  scheduler.start(app);
}

export function onTray(id, app) {
  if (id == null || id === 'show') app.win.show();
  else if (id === 'quit') app.quit();
}

export function onMenu(id, app) {
  app.push('menu', { id });
}

export function onNotificationClick(id, app) {
  app.win.show();
  if (id.startsWith('sched:')) app.push('scheduler:open', { id: id.slice('sched:'.length) });
}

export function onNavigate(info, app) {
  if (info.kind === 'policy' && info.url.startsWith(CONFIG.oauthRedirect)) {
    const token = new URL(info.url).searchParams.get('access_token');
    if (token) {
      void app.secrets.set('groupme_token', token).catch(() => app.store.set('groupme_token', token));
      app.push('auth:token', { token });
    app.window(info.window).close();
    return 'deny';
  }
  if (info.url.startsWith('mailto:') || info.url.startsWith('tel:')) return 'external';
  return undefined;
}
export function onQuit() {
  appRef = null;
}
