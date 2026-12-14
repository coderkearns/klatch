import { signal, computed } from './ui/h.js';
import { compareIds } from '../lib/ids.js';

export const session = signal(null);
export const groups = signal(new Map());
export const chats = signal(new Map());
export const pinnedKeys = signal(new Set());
export const readReceipts = signal(new Map());
export const activeKey = signal(null);
export const threads = signal(new Map());
export const typing = signal(new Map());
export const settings = signal({ textScale: 1, sendOnEnter: true, clock24: false, notifications: true, sendReadReceipts: true, showOnline: true, linkPreviews: true, plugins: {} });
export const connection = signal('offline');
export const toasts = signal([]);
export const powerups = signal(null);
export const scheduledPending = signal(0);

export const conversationList = computed(() => {
  const me = session.value?.me?.id;
  const receiptMap = readReceipts.value;
  return [...groups.value.values(), ...chats.value.values()].map((conversation) => {
    const last = conversation.lastMessage;
    const lastRead = receiptMap.get(conversation.conversationId);
    return { ...conversation, unread: Boolean(last?.id && last.senderId !== me && (!lastRead || compareIds(last.id, lastRead) > 0)) };
  }).sort((a, b) => {
    const ap = pinnedKeys.value.has(a.key), bp = pinnedKeys.value.has(b.key);
    if (ap !== bp) return ap ? -1 : 1;
    return (Date.parse(b.lastMessage?.createdAt || b.updatedAt || '') || 0) - (Date.parse(a.lastMessage?.createdAt || a.updatedAt || '') || 0);
  });
});
