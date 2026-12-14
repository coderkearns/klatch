import { effect } from './ui/h.js';
import * as state from './state.js';

export function startNotifications({ platform, events, services }) {
  const notify = ({ message, conversation, key }) => {
    if (!message || !conversation || !key || !state.settings.value.notifications || conversation.muted) return;
    if (String(message.senderId) === String(state.session.value?.me?.id) || message.system) return;
    if (platform.isFocused() && key === state.activeKey.value) return;
    const text = message.text || (message.attachments?.length ? 'sent an attachment' : '');
    platform.notify({ title: conversation.name || 'Klatch', body: message.name ? `${message.name}: ${text}` : text, tag: `conv:${key}` }).catch(() => {});
  };
  const offMessage = events.on('message:new', notify);
  const updateBadge = () => Promise.resolve(platform.setBadge(state.conversationList.value.filter((conversation) => conversation.unread).length)).catch(() => {});
  const stopEffect = effect(updateBadge);
  const offClick = platform.onNotificationClick((tag) => {
    if (tag?.startsWith('conv:')) services.openConversation(tag.slice(5));
  });
  return () => { offMessage(); offClick(); stopEffect(); };
}
