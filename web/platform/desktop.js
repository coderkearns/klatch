import { CONFIG } from '../config.js';

const tiny = window.tiny;
export const platform = {
  kind: 'desktop',
  storage: {
    get(key) { return tiny.store.get(key); },
    set(key, value) { return tiny.store.set(key, value); },
    remove(key) { return tiny.store.delete(key); },
  },
  token: {
    async get() { return await tiny.secrets.get('groupme_token') || await tiny.store.get('groupme_token'); },
    async set(value) {
      try { if (await tiny.secrets.set('groupme_token', value)) return; } catch {}
      await tiny.store.set('groupme_token', value);
    },
    async clear() {
      try { await tiny.secrets.delete('groupme_token'); } catch {}
      await tiny.store.delete('groupme_token');
    },
  },
  notify({ title, body, tag }) { return tiny.notify(title, body, { id: tag }); },
  onNotificationClick(callback) { return tiny.app.onNotificationClick(callback); },
  setBadge() {},
  openExternal(url) { return tiny.app.shell.open(url); },
  startOAuth() { return tiny.win.open('oauth', { page: CONFIG.authorizeUrl, size: '520x760' }); },
  onAuthToken(callback) { return tiny.api.on('auth:token', ({ token }) => callback(token)); },
  isFocused() { return document.visibilityState === 'visible' && document.hasFocus(); },
};
