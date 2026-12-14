import { definePlugin } from '../../app/plugins.js';
import { html, useState } from '../../app/ui/h.js';
import { isSafeUrl } from '../../lib/text.js';

function imageUrl(value, large = false) {
  if (!isSafeUrl(value)) return '';
  return large && /^https?:\/\/i\.groupme\.com\//i.test(value) && !/\.large(?:\?|$)/.test(value) ? `${value}.large` : value;
}
function Lightbox({ close, images, initial }) {
  const [index, setIndex] = useState(initial);
  const src = images[index];
  return html`<section class="media-lightbox"><button type="button" aria-label="Previous image" disabled=${images.length < 2} onClick=${() => setIndex((index - 1 + images.length) % images.length)}>‹</button><img src=${src} alt="Conversation image" /><button type="button" aria-label="Next image" disabled=${images.length < 2} onClick=${() => setIndex((index + 1) % images.length)}>›</button><a href=${src} target="_blank" rel="noopener noreferrer">Open original</a><button type="button" onClick=${() => close(null)}>Close</button></section>`;
}
function ImageAttachment({ attachment, message, conversation, ctx }) {
  const src = imageUrl(attachment.url, true);
  const images = (ctx.state.threads.value.get(conversation.key)?.items || []).flatMap((item) => (item.attachments || []).filter((entry) => entry.type === 'image').map((entry) => imageUrl(entry.url, false))).filter(Boolean);
  const index = Math.max(0, images.indexOf(imageUrl(attachment.url, false)));
  return src ? html`<button type="button" class="message-image-button" onClick=${() => ctx.ui.dialog(Lightbox, { images, initial: index })}><img class="message-image" src=${src} alt="Shared image" loading="lazy" /></button>` : html`<span class="unsupported-chip">Invalid image URL</span>`;
}
function VideoAttachment({ attachment }) {
  const src = imageUrl(attachment.url), poster = imageUrl(attachment.preview_url);
  return src ? html`<video controls preload="metadata" src=${src} poster=${poster || undefined}></video>` : null;
}
function LocationAttachment({ attachment, ctx }) {
  const lat = Number(attachment.lat), lng = Number(attachment.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return html`<span class="unsupported-chip">Invalid location</span>`;
  const url = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=16/${lat}/${lng}`;
  return html`<a class="location-card" href=${url} target="_blank" rel="noopener noreferrer" onClick=${(event) => { event.preventDefault(); ctx.platform.openExternal(url); }}><strong>${attachment.name || 'Shared location'}</strong><span>${lat.toFixed(5)}, ${lng.toFixed(5)}</span></a>`;
}
function CopilotAttachment({ attachment }) {
  const citations = attachment.citations || [];
  return html`<section class="copilot-attachment"><span class="copilot-badge">Copilot</span>${citations.map((citation) => html`<p>${isSafeUrl(citation.url) ? html`<a href=${citation.url} target="_blank" rel="noopener noreferrer">${citation.title || citation.url}</a>` : citation.title || 'Source'}</p>`)}</section>`;
}

export default definePlugin({
  id: 'media', name: 'Media',
  setup(ctx) {
    ctx.ui.attachmentRenderer('image', (props) => html`<${ImageAttachment} ...${props} ctx=${ctx} />`);
    ctx.ui.attachmentRenderer('video', VideoAttachment);
    ctx.ui.attachmentRenderer('location', (props) => html`<${LocationAttachment} ...${props} ctx=${ctx} />`);
    ctx.ui.attachmentRenderer('copilot', CopilotAttachment);
    ctx.ui.attachmentRenderer('split', ({ attachment }) => html`<span class="unsupported-chip">Split (legacy)${attachment.amount != null ? ` · ${attachment.amount}` : ''}</span>`);
    return () => {};
  },
});
