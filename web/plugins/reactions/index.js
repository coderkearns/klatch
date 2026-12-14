import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';

const QUICK = ['❤️', '😂', '😮', '😢', '😡', '👍'];
const isOneEmoji = (value) => /\p{Extended_Pictographic}/u.test(value) && [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].length === 1;
function writeReactions(ctx, conversation, messageId, reactions) {
  const thread = ctx.state.threads.value.get(conversation.key);
  if (!thread) return;
  const items = thread.items.map((item) => String(item.id) === String(messageId) ? { ...item, reactions: reactions || [] } : item);
  ctx.state.threads.value = new Map(ctx.state.threads.value).set(conversation.key, { ...thread, items });
}
function toLikeIcon(value) {
  return value?.type === 'emoji'
    ? { type: 'emoji', pack_id: value.packId ?? value.pack_id, pack_index: value.packIndex ?? value.pack_index }
    : { type: 'unicode', code: value?.code };
}
function ReactionPicker({ close, icon }) {
  const [other, setOther] = useState(false), [value, setValue] = useState('');
  const list = icon?.type === 'emoji' ? [icon, ...QUICK.map((code) => ({ type: 'unicode', code }))] : QUICK.map((code) => ({ type: 'unicode', code }));
  return html`<section class="reaction-picker"><h2>React</h2><div class="reaction-options">${list.map((item) => html`<button type="button" aria-label=${item.code || 'GroupMe emoji'} onClick=${() => close(item)}>${item.code || '✨'}</button>`)}</div>
    ${other ? html`<form onSubmit=${(event) => { event.preventDefault(); if (isOneEmoji(value)) close({ type: 'unicode', code: value }); }}><label>Other emoji<input autofocus value=${value} onInput=${(e) => setValue(e.currentTarget.value)} /></label><button disabled=${!isOneEmoji(value)}>React</button></form>` : html`<button type="button" onClick=${() => setOther(true)}>Other…</button>`}<button type="button" onClick=${() => close(null)}>Cancel</button></section>`;
}
function ReactionChip({ reaction, message, conversation, ctx }) {
  const [names, setNames] = useState([]);
  const ids = reaction.userIds || reaction.user_ids || [];
  useEffect(() => {
    let live = true;
    const load = conversation.kind === 'group' ? ctx.services.getMembers(conversation.id).then((members) => members.filter((member) => ids.some((id) => String(id) === String(member.userId))).map((member) => member.nickname || member.name)) : Promise.all(ids.map((id) => ctx.api.getUser(id).then((user) => user?.name).catch(() => null))).then((values) => values.filter(Boolean));
    load.then((values) => { if (live) setNames(values); }).catch(() => {});
    return () => { live = false; };
  }, [message.id, ids.join(',')]);
  const mine = ids.some((id) => String(id) === String(ctx.state.session.value?.me?.id));
  const label = reaction.code || (reaction.type === 'emoji' ? '✨' : '');
  let pressTimer, longPressed = false;
  const showReactors = () => { longPressed = true; ctx.toast(names.join(', ') || 'No reactors listed', { kind: 'info' }); };
  const toggle = async () => {
    if (longPressed) { longPressed = false; return; }
    const icon = toLikeIcon(reaction);
    const reactions = mine
      ? await ctx.api.unreact(conversation.conversationId, message.id, icon)
      : await ctx.api.react(conversation.conversationId, message.id, icon);
    writeReactions(ctx, conversation, message.id, reactions);
  };
  return html`<button class="reaction-chip" type="button" title=${names.join(', ') || 'No reactors listed'} aria-label=${`${label}, ${ids.length} reactions. ${names.join(', ')}`} onClick=${toggle} onContextMenu=${(event) => { event.preventDefault(); showReactors(); }} onTouchStart=${() => { pressTimer = setTimeout(showReactors, 500); }} onTouchEnd=${() => clearTimeout(pressTimer)} onTouchMove=${() => clearTimeout(pressTimer)}>${label} ${ids.length}</button>`;
}

export default definePlugin({
  id: 'reactions', name: 'Reactions',
  setup(ctx) {
    ctx.ui.messageAction({ id: 'react', label: 'React', icon: '☺', order: 15, run: async (message, conversation) => {
      const group = conversation.kind === 'group' ? ctx.state.groups.value.get(conversation.key) : null;
      const custom = group?.likeIcon?.type === 'emoji' ? { type: 'emoji', packId: group.likeIcon.packId ?? group.likeIcon.pack_id, packIndex: group.likeIcon.packIndex ?? group.likeIcon.pack_index } : null;
      const icon = await ctx.ui.dialog(ReactionPicker, { icon: custom });
      if (!icon) return;
      writeReactions(ctx, conversation, message.id, await ctx.api.react(conversation.conversationId, message.id, toLikeIcon(icon)));
    } });
    ctx.ui.reactionRenderer({ id: 'reaction-chip', Component: (props) => html`<${ReactionChip} ...${props} ctx=${ctx} />` });
    return () => {};
  },
});
