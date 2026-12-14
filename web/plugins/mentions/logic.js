import { computeLoci } from '../../lib/text.js';

export function applyMentions(draft) {
  const mentions = draft?.meta?.mentions || [];
  if (!mentions.length) return draft;
  const attachment = computeLoci(String(draft.text || ''), mentions);
  if (!attachment) return draft;
  const attachments = (draft.attachments || []).filter((item) => item?.type !== 'mentions');
  return { ...draft, attachments: [...attachments, attachment] };
}
