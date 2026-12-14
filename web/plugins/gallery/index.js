import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';

function GalleryPanel({ conversation, ctx }) {
  const [items, setItems] = useState([]), [before, setBefore] = useState(null), [loading, setLoading] = useState(false), [error, setError] = useState('');
  const load = async (cursor, append = false) => { setLoading(true); setError(''); try { const result = await ctx.api.getGallery(conversation.conversationId, cursor ? { before: cursor } : {}); const next = result?.gallery || result?.items || result || []; setItems((old) => append ? [...old, ...next] : next); setBefore(next.at(-1)?.gallery_ts || next.at(-1)?.created_at || null); } catch (e) { setError(e.message); } finally { setLoading(false); } };
  useEffect(() => { setItems([]); setBefore(null); load(null); }, [conversation.conversationId]);
  return html`<div class="panel-content"><div class="gallery-grid">${items.map((item) => { const src = item.url || item.picture_url || item.preview_url; return html`<a href=${src || '#'} target="_blank" rel="noreferrer" title=${item.name || item.type || 'Media'}>${src && html`<img src=${src} alt=${item.name || 'Conversation media'} loading="lazy" />`}${!src && html`<span>${item.name || item.type || 'File'}</span>`}</a>`; })}</div>${error && html`<p>${error}</p>`}${!items.length && !loading && !error && html`<p>No media yet.</p>`}${before && html`<button class="button secondary" disabled=${loading} onClick=${() => load(before, true)}>${loading ? 'Loading…' : 'Load older'}</button>`}</div>`;
}
export default definePlugin({ id: 'gallery', name: 'Media gallery', setup(ctx) {
  ctx.ui.conversationPanel({ id: 'gallery', title: 'Media', icon: '▧', when: (c) => c.kind === 'group' || c.kind === 'dm', Component: ({ conversation }) => html`<${GalleryPanel} conversation=${conversation} ctx=${ctx} />` });
} });
