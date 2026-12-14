import { definePlugin } from '../../app/plugins.js';
import { html, signal, useEffect, useState } from '../../app/ui/h.js';

const replyTargets = signal(new Map());

function ReplyAccessory({ composer, ctx }) {
  const [reply, setReply] = useState(composer.draft.value.meta.replies || null);
  const queued = replyTargets.value.get(composer.conversation.key) || null;
  useEffect(() => composer.draft.subscribe((draft) => setReply(draft.meta?.replies || null)), [composer.draft]);
  useEffect(() => {
    if (!reply && queued) composer.setMeta('replies', queued);
  }, [queued, reply]);
  const targetInfo = reply || queued;
  if (!targetInfo) return null;
  const target = ctx.state.threads.value.get(composer.conversation.key)?.items.find((item) => String(item.id) === String(targetInfo.messageId));
  const cancel = () => {
    composer.setMeta('replies', null);
    const next = new Map(replyTargets.value); next.delete(composer.conversation.key); replyTargets.value = next;
  };
  return html`<div class="replying-to"><span>Replying to ${target?.name || 'message'}: ${(target?.text || '').slice(0, 100)}</span><button type="button" aria-label="Cancel reply" onClick=${cancel}>×</button></div>`;
}

function ReplyAttachment({ attachment, message, conversation, ctx }) {
  const original = ctx.state.threads.value.get(conversation.key)?.items.find((item) => String(item.id) === String(attachment.reply_id));
  const quote = attachment.text || original?.text || 'Replied message';
  const scrollToReply = async () => {
    for (let i = 0; i < 5; i++) {
      const node = document.querySelector(`[data-message-id="${CSS.escape(String(attachment.reply_id))}"]`);
      if (node) { node.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const before = ctx.state.threads.value.get(conversation.key)?.items.length || 0;
      await ctx.services.loadOlder(conversation.key);
      if ((ctx.state.threads.value.get(conversation.key)?.items.length || 0) === before) break;
    }
    ctx.toast('Original message is too far back', { kind: 'info' });
  };
  return html`<button type="button" class="reply-quote" onClick=${scrollToReply}><strong>${original?.name || message.name || 'Reply'}</strong><span>${quote}</span></button>`;
}

export default definePlugin({
  id: 'replies', name: 'Replies',
  setup(ctx) {
    ctx.ui.messageAction({ id: 'reply', label: 'Reply', icon: '↩', order: 10, run(message, conversation) {
      const target = { messageId: message.id, userId: message.senderId, baseReplyId: message.raw?.base_reply_id || message.id };
      const next = new Map(replyTargets.value); next.set(conversation.key, target); replyTargets.value = next;
    } });
    ctx.ui.attachmentRenderer('reply', (props) => html`<${ReplyAttachment} ...${props} ctx=${ctx} />`);
    ctx.ui.composerAccessory({ id: 'reply-accessory', order: 10, Component: (props) => html`<${ReplyAccessory} ...${props} ctx=${ctx} />` });
    ctx.hooks.beforeSend((draft, conversation) => {
      const reply = draft.meta?.replies;
      if (!reply) return draft;
      const targets = new Map(replyTargets.value);
      targets.delete(conversation?.key);
      replyTargets.value = targets;
      const target = ctx.state.threads.value.get(conversation?.key)?.items.find((item) => String(item.id) === String(reply.messageId));
      const baseReplyId = target?.raw?.base_reply_id || target?.id || reply.baseReplyId;
      return { ...draft, attachments: [...(draft.attachments || []), { type: 'reply', user_id: String(reply.userId), reply_id: String(reply.messageId), base_reply_id: String(baseReplyId) }] };
    });
    return () => {};
  },
});
