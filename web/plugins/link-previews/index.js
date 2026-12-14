import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';
import { isSafeUrl } from '../../lib/text.js';

const previewCache = new Map();
function fetchPreview(api, url) {
  if (!previewCache.has(url)) {
    const request = Promise.resolve().then(() => api.getUrlPreview(url)).catch(() => null);
    previewCache.set(url, request);
  }
  return previewCache.get(url);
}
function PreviewCard({ segment, ctx }) {
  const [preview, setPreview] = useState(previewCache.get(segment.href)?.value || null);
  useEffect(() => {
    if (!isSafeUrl(segment.href) || !ctx.state.settings.value.linkPreviews) return;
    let live = true;
    fetchPreview(ctx.api, segment.href).then((value) => { if (live) setPreview(value); });
    return () => { live = false; };
  }, [segment.href, ctx.state.settings.value.linkPreviews]);
  if (!preview || !ctx.state.settings.value.linkPreviews) return null;
  const title = preview.title || preview.name || segment.href;
  const description = preview.description || preview.summary;
  const site = preview.site_name || preview.site || preview.domain;
  const image = preview.image || preview.thumbnail_url || preview.image_url;
  return html`<a class="link-preview-card" href=${segment.href} target="_blank" rel="noreferrer noopener">${isSafeUrl(image) && html`<img src=${image} alt="" loading="lazy" />`}<span><strong>${title}</strong>${description && html`<small>${description}</small>`}${site && html`<em>${site}</em>`}</span></a>`;
}

export default definePlugin({
  id: 'link-previews', name: 'Link previews',
  setup(ctx) {
    ctx.ui.linkPreviewRenderer({ id: 'link-preview-card', Component: (props) => html`<${PreviewCard} ...${props} ctx=${ctx} />` });
    return () => {};
  },
});
