import { CONFIG } from '../config.js';

const TOKEN_KEY = 'klatch.token';
export const platform = {
  kind: 'web',
  storage: {
    async get(key) { const raw = localStorage.getItem(key); if (raw == null) return null; try { return JSON.parse(raw); } catch { return raw; } },
    async set(key, value) { localStorage.setItem(key, JSON.stringify(value)); return true; },
    async remove(key) { localStorage.removeItem(key); },
  },
  token: {
    async get() { return localStorage.getItem(TOKEN_KEY); },
    async set(value) { localStorage.setItem(TOKEN_KEY, value); },
    async clear() { localStorage.removeItem(TOKEN_KEY); },
  },
  async notify({ title, body, tag }) {
    if (globalThis.Notification?.permission !== 'granted' || !navigator.serviceWorker) return;
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, { body, tag });
  },
  onNotificationClick(callback) {
    const onMessage = (event) => { if (event.data?.type === 'notification-click') callback(event.data.tag); };
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
  },
  async setBadge(count) {
    if (count > 0 && navigator.setAppBadge) await navigator.setAppBadge(count);
    else if (!count && navigator.clearAppBadge) await navigator.clearAppBadge();
  },
  openExternal(url) { window.open(url, '_blank', 'noopener,noreferrer'); },
  startOAuth() { location.assign(CONFIG.authorizeUrl); },
  onAuthToken() { return () => {}; },
  isFocused() { return document.visibilityState === 'visible' && document.hasFocus(); },
};
