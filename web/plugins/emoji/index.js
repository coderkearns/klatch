import { definePlugin } from '../../app/plugins.js';
import { html, useState } from '../../app/ui/h.js';

const PLACEHOLDER = '\uFFFD';
function inlineUrl(pack) {
  const inline = pack?.meta?.inline;
  if (typeof inline === 'string') return inline;
  if (inline && typeof inline === 'object') return inline['160'] || inline.mdpi || inline.url || '';
  return '';
}
function EmojiPicker({ close, packs }) {
  const [selected, setSelected] = useState(0);
  const pack = packs[selected];
  const count = Number(pack?.meta?.count || pack?.meta?.emoji_count || 60);
  return html`<section class="emoji-picker"><h2>GroupMe emoji</h2><nav>${packs.map((entry, i) => html`<button type="button" class=${selected === i ? 'active' : ''} onClick=${() => setSelected(i)}>${entry.name || `Pack ${entry.meta?.pack_id}`}</button>`)}</nav><div class="emoji-grid">${Array.from({ length: Math.min(Math.max(count, 1), 300) }, (_, index) => html`<button type="button" aria-label=${`${pack?.name || 'Emoji'} ${index + 1}`} onClick=${() => close([String(pack?.meta?.pack_id ?? pack?.id), index])}><span style=${{ backgroundImage: `url("${inlineUrl(pack)}")`, backgroundSize: '20px auto', backgroundPosition: `0 -${index * 20}px` }}></span></button>`)}</div><button type="button" onClick=${() => close(null)}>Close</button></section>`;
}

export default definePlugin({
  id: 'emoji', name: 'Emoji',
  setup(ctx) {
    ctx.ui.inlineRenderer('emoji', ({ segment }) => {
      const pack = ctx.state.powerups.value?.powerups?.find((item) => String(item.meta?.pack_id ?? item.id) === String(segment.packId));
      const src = inlineUrl(pack);
      return src ? html`<span class="groupme-emoji" role="img" aria-label="GroupMe emoji" style=${{ display: 'inline-block', width: '20px', height: '20px', verticalAlign: 'text-bottom', backgroundImage: `url("${src}")`, backgroundSize: '20px auto', backgroundPosition: `0 -${Number(segment.index) * 20}px` }}></span>` : segment.placeholder;
    });
    ctx.ui.composerAction({ id: 'groupme-emoji', label: 'GroupMe emoji', icon: '☺', order: 30, run: async (composer) => {
      const packs = ctx.state.powerups.value?.powerups || [];
      if (!packs.length) { ctx.toast('Emoji catalog is still loading', { kind: 'info' }); return; }
      const choice = await ctx.ui.dialog(EmojiPicker, { packs });
      if (!choice) return;
      composer.insertText(PLACEHOLDER);
      const current = composer.draft.value.meta.emoji || [];
      composer.setMeta('emoji', [...current, choice]);
    } });
    ctx.hooks.beforeSend((draft) => {
      const charmap = draft.meta?.emoji || [];
      if (!charmap.length) return draft;
      return { ...draft, attachments: [...(draft.attachments || []), { type: 'emoji', placeholder: PLACEHOLDER, charmap }] };
    });
    return () => {};
  },
});
