import { html } from './h.js';

const paths = {
  send: html`<path d="M4 12 20 4l-5 16-3-7-8-1Z"/><path d="m12 13 4-4"/>`,
  clock: html`<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>`,
  image: html`<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-5 3 3 3-4 5 6"/>`,
  paperclip: html`<path d="m8 12.5 6.7-6.7a3.2 3.2 0 0 1 4.5 4.5l-8.1 8.1a5 5 0 0 1-7.1-7.1l8-8"/>`,
  'map-pin': html`<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/>`,
  smile: html`<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2M9 9h.01M15 9h.01"/>`,
  reply: html`<path d="m9 8-5 4 5 4"/><path d="M4 12h9a7 7 0 0 1 7 7v1"/>`,
  more: html`<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>`,
  pin: html`<path d="m16 4 4 4-4 1-3 4-1 4-2-2-5 5"/><path d="m9 6 9 9"/>`,
  trash: html`<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>`,
  edit: html`<path d="m4 16-.8 4.8L8 20l11-11a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>`,
  copy: html`<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>`,
  settings: html`<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.6 2.6l-.1-.1a1.8 1.8 0 0 0-3 1.3v.2a1.8 1.8 0 1 1-3.6 0v-.2a1.8 1.8 0 0 0-3-1.3l-.1.1a1.8 1.8 0 1 1-2.6-2.6l.1-.1a1.8 1.8 0 0 0-1.3-3H3.1a1.8 1.8 0 1 1 0-3.6h.2a1.8 1.8 0 0 0 1.3-3l-.1-.1a1.8 1.8 0 1 1 2.6-2.6l.1.1a1.8 1.8 0 0 0 3-1.3v-.2a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3 1.3l.1-.1a1.8 1.8 0 1 1 2.6 2.6l-.1.1a1.8 1.8 0 0 0 1.3 3h.2a1.8 1.8 0 1 1 0 3.6h-.2a1.8 1.8 0 0 0-1.3 3Z"/>`,
  search: html`<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>`,
  back: html`<path d="m14.5 5-7 7 7 7"/><path d="M8 12h12"/>`,
  close: html`<path d="m6 6 12 12M18 6 6 18"/>`,
  users: html`<path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="7" r="3.5"/><path d="M20 20v-1.5a4 4 0 0 0-3-3.9M15.5 3.7a3.5 3.5 0 0 1 0 6.6"/>`,
  calendar: html`<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>`,
  poll: html`<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="7" cy="6" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="17" cy="18" r="1"/>`,
  'bell-off': html`<path d="M10 5a6 6 0 0 1 10 4v4l2 3H9M4 4l16 16M6 14l-2 2h11M10 20a2 2 0 0 0 4 0"/>`,
  plus: html`<path d="M12 5v14M5 12h14"/>`,
  check: html`<path d="m5 12 4 4L19 6"/>`,
  alert: html`<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v4m0 3h.01"/>`,
  video: html`<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/>`,
  file: html`<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Z"/><path d="M13 3v7h7M8 14h8m-8 4h8"/>`,
};

export function Icon({ name, size = 18, strokeWidth = 1.7, class: className = '' }) {
  return html`<svg class=${className} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${strokeWidth} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.alert}</svg>`;
}
