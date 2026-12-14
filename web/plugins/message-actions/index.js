import { definePlugin } from '../../app/plugins.js';
import { html, signal, useEffect, useState } from '../../app/ui/h.js';

const editTargets = signal(new Map());
const memberRoles = signal(new Map());

function ConfirmDialog({ close, title, children }) {
  return html`<section><h2>${title}</h2><p>${children}</p><button type="button" onClick=${() => close(true)}>Confirm</button><button type="button" onClick=${() => close(false)}>Cancel</button></section>`;
}
function updateMessage(ctx, conversation, messageId, patch) {
  const thread = ctx.state.threads.value.get(conversation.key);
  if (!thread) return;
  ctx.state.threads.value = new Map(ctx.state.threads.value).set(conversation.key, { ...thread, items: thread.items.map((item) => String(item.id) === String(messageId) ? { ...item, ...patch } : item) });
}
function EditAccessory({ composer, ctx }) {
  const request = editTargets.value.get(composer.conversation.key);
  useEffect(() => {
    if (!request) { composer.setSendHandler(null); return; }
    composer.setText(request.message.text || '');
    const handler = async (_composer, draft) => {
      const updated = await ctx.api.editMessage(request.conversation.id, request.message.id, { text: draft.text || '', attachments: request.message.attachments || [] });
      updateMessage(ctx, request.conversation, request.message.id, { text: updated?.text ?? draft.text, attachments: updated?.attachments ?? request.message.attachments, updatedAt: updated?.updated_at || new Date().toISOString() });
      const next = new Map(editTargets.value); next.delete(composer.conversation.key); editTargets.value = next;
      await ctx.services.refreshConversation(composer.conversation.key);
    };
    composer.setSendHandler(handler);
    return () => composer.setSendHandler(null);
  }, [request, composer]);
  if (!request) return null;
  return html`<div class="editing-message"><span>Editing message</span><button type="button" onClick=${() => { const next = new Map(editTargets.value); next.delete(composer.conversation.key); editTargets.value = next; composer.setSendHandler(null); composer.clear(); }}>Cancel edit</button></div>`;
}
function PinnedPanel({ conversation, ctx }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    const load = () => ctx.api.getPinnedGroupMessages(conversation.id).then((result) => { if (live) { setItems(result?.messages || result || []); setError(''); } }).catch((e) => { if (live) setError(e.message); });
    load();
    const off = ctx.events.on('message:pins-updated', (key) => { if (key === conversation.key) load(); });
    return () => { live = false; off?.(); };
  }, [conversation.id]);
  return html`<section class="pinned-messages">${error && html`<p>${error}</p>`}${items.map((item) => html`<article><strong>${item.name || item.user_name || 'Pinned message'}</strong><p>${item.text || ''}</p><button type="button" onClick=${async () => { await ctx.api.unpinMessage(conversation.conversationId, item.id); await ctx.api.getPinnedGroupMessages(conversation.id); ctx.events.emit('message:pins-updated', conversation.key); }}>Unpin</button></article>`)}</section>`;
}

export default definePlugin({
  id: 'message-actions', name: 'Message actions',
  setup(ctx) {
    const meId = () => String(ctx.state.session.value?.me?.id);
    const refreshRoles = async (conversation) => {
      if (conversation.kind !== 'group') return;
      try {
        const members = await ctx.services.getMembers(conversation.id);
        const roles = members.find((member) => String(member.userId) === meId())?.roles || [];
        memberRoles.value = new Map(memberRoles.value).set(conversation.key, roles.map((role) => String(role).toLowerCase()));
      } catch {}
    };
    const offOpened = ctx.events.on('conversation:opened', refreshRoles);
    ctx.ui.messageAction({ id: 'copy-text', label: 'Copy text', icon: '▢', order: 5, async run(message) {
      await navigator.clipboard.writeText(message.text || '');
      ctx.toast('Message copied', { kind: 'success' });
    } });
    ctx.ui.messageAction({ id: 'edit-message', label: 'Edit', icon: '✎', order: 20, when: (message, conversation, me) => conversation.kind === 'group' && String(message.senderId) === String(me?.id) && !message.deletedAt, run(message, conversation) {
      const next = new Map(editTargets.value); next.set(conversation.key, { message, conversation }); editTargets.value = next;
    } });
    ctx.ui.messageAction({ id: 'delete-message', label: 'Delete', icon: '⌫', order: 25, when: (message, conversation, me) => String(message.senderId) === String(me?.id) || memberRoles.value.get(conversation.key)?.some((role) => ['admin', 'owner'].includes(role)), run: async (message, conversation) => {
      const confirmed = await ctx.ui.dialog(ConfirmDialog, { title: 'Delete message?', children: 'This message will be removed from the conversation.' });
      if (!confirmed) return;
      await ctx.api.deleteMessage(conversation.conversationId, message.id);
      updateMessage(ctx, conversation, message.id, { deletedAt: new Date().toISOString() });
      await ctx.services.refreshConversation(conversation.key);
    } });
    ctx.ui.messageAction({ id: 'pin-message', label: 'Pin', icon: '⌖', order: 30, when: (message, conversation) => conversation.kind === 'group' && !message.pinnedAt, run: async (message, conversation) => {
      await ctx.api.pinMessage(conversation.conversationId, message.id);
      await ctx.api.getPinnedGroupMessages(conversation.id);
      ctx.events.emit('message:pins-updated', conversation.key);
      await ctx.services.refreshConversation(conversation.key);
    } });
    ctx.ui.messageAction({ id: 'unpin-message', label: 'Unpin', icon: '⌖', order: 31, when: (message, conversation) => conversation.kind === 'group' && Boolean(message.pinnedAt), run: async (message, conversation) => {
      await ctx.api.unpinMessage(conversation.conversationId, message.id);
      await ctx.api.getPinnedGroupMessages(conversation.id);
      ctx.events.emit('message:pins-updated', conversation.key);
      await ctx.services.refreshConversation(conversation.key);
    } });
    ctx.ui.conversationPanel({ id: 'pinned-messages', title: 'Pinned', icon: '⌖', order: 5, when: (conversation) => conversation.kind === 'group', Component: (props) => html`<${PinnedPanel} ...${props} ctx=${ctx} />` });
    ctx.ui.composerAccessory({ id: 'message-edit-accessory', order: 0, Component: (props) => html`<${EditAccessory} ...${props} ctx=${ctx} />` });
    return () => { offOpened?.(); };
  },
});
