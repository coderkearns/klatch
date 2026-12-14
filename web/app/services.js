import { createGroupMeClient } from '../lib/groupme.js';
import { createFayeClient } from '../lib/faye.js';
import { compareIds, dmChannel } from '../lib/ids.js';
import { normalizeChat, normalizeGroup, normalizeMessage, applySystemEvent } from '../lib/normalize.js';
import * as state from './state.js';
import { createAppEvents } from './events.js';

export const events = createAppEvents();
let api, faye, fetchImpl, demoMode = false, currentToken = null, showToast = () => {}, readTimer, typingSent = new Map(), memberCache = new Map();
let context, activeChannel = null;
export const apiProxy = new Proxy({}, { get(_target, key) { const method = api?.[key]; return typeof method === 'function' ? method.bind(api) : method; } });

export function configureServices(ctx) { context = ctx; showToast = ctx.toast; }
export function transport() { return { fetch: fetchImpl, token: currentToken, demo: demoMode }; }
const unwrap = (value) => value?.response ?? value?.payload ?? value;
const replaceStateMap = (signal, key, value) => { const next = new Map(signal.value); next.set(key, value); signal.value = next; };
function normalizeThread(raw, kind) { return (raw || []).map((message) => normalizeMessage(message, kind)).sort((a, b) => compareIds(a.id, b.id)); }
function normalizeConversation(raw, normalized) {
  const last = raw?.last_message || raw?.lastMessage || raw?.messages?.[0];
  if (!normalized.lastMessage || !last) return normalized;
  return { ...normalized, lastMessage: { ...normalized.lastMessage, senderId: last.user_id ?? last.sender_id ?? null } };
}
function targetFor(conversation) { return { kind: conversation.kind, id: conversation.id }; }
function mergeMessages(key, incoming, count) {
  const old = state.threads.value.get(key) || { items: [], count: 0, loadingOlder: false, reachedStart: false };
  const byId = new Map(old.items.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  const items = [...byId.values()].sort((a, b) => compareIds(a.id, b.id));
  replaceStateMap(state.threads, key, { ...old, items, count: Math.max(old.count || 0, count || 0), loadingOlder: false });
}
async function fetchConversationPage(conversation, beforeId, limit = 50) {
  const response = conversation.kind === 'group'
    ? await api.getGroupMessages(conversation.id, { beforeId, limit })
    : await api.getDirectMessages(conversation.id, { beforeId, limit });
  const rows = response?.messages || response?.direct_messages || [];
  return { messages: normalizeThread(rows, conversation.kind), count: response?.count ?? rows.length };
}

export async function bootstrap(token, { demo = false } = {}) {
  await signOut(null, false);
  currentToken = token || null;
  demoMode = Boolean(demo);
  const demoTransport = demoMode ? await import('../demo/transport.js') : null;
  const fixtures = demoMode ? await import('../demo/fixtures.js') : null;
  fetchImpl = demoMode ? demoTransport.createDemoFetch(fixtures.fixtures) : window.fetch.bind(window);
  api = createGroupMeClient({ token: token || 'demo-token', fetch: fetchImpl });
  let meRaw;
  try { meRaw = unwrap(await api.getMe()); }
  catch (error) { if (error.status === 401) await signOut('Session expired. Sign in again.'); throw error; }
  const me = meRaw?.user || meRaw;
  if (me?.id != null) me.id = String(me.id);
  state.session.value = { token, me, demo: demoMode };
  try {
    const [groupsRaw, chatsRaw, pinsRaw, receiptsRaw] = await Promise.all([api.getAllGroups(), api.getAllChats(), api.getPinnedConversations(), api.getReadReceipts()]);
    const groupItems = groupsRaw?.groups || groupsRaw || [];
    const chatItems = chatsRaw?.chats || chatsRaw || [];
    state.groups.value = new Map(groupItems.map((item) => { const v = normalizeConversation(item, normalizeGroup(item)); return [v.key, v]; }));
    state.chats.value = new Map(chatItems.map((item) => { const v = normalizeConversation(item, normalizeChat(item, me.id)); return [v.key, v]; }));
    const ids = pinsRaw?.pinned_conversation_ids || pinsRaw || [];
    state.pinnedKeys.value = new Set(ids.map((id) => String(id).startsWith('group:') || String(id).startsWith('dm:') ? id : `group:${id}`));
    const receipts = receiptsRaw?.receipts || receiptsRaw || [];
    state.readReceipts.value = new Map(receipts.map((r) => [r.conversation_id, r.last_read_message_id]));
  } catch (error) { showToast(error.message, { kind: 'error' }); throw error; }
  const WS = demoMode ? demoTransport.createDemoWebSocket(fixtures.fixtures) : window.WebSocket;
  faye = createFayeClient({ url: 'wss://push.groupme.com/faye', token, WebSocketImpl: WS,
    onMessage: (channel, data) => applyIncoming(data),
    onStatus: (status) => { state.connection.value = status; if (status === 'online') resync(); },
  });
  faye.connect();
  faye.subscribe(`/user/${me.id}`);
  Promise.resolve().then(() => api.getPowerups()).then((value) => { state.powerups.value = value; }).catch(() => {});
  syncPresence();
  events.emit('auth:changed', state.session.value);
  return state.session.value;
}

export async function signOut(reason, clearToken = true) {
  if (faye) { faye.close(); faye = null; }
  stopPresence();
  if (clearToken && context?.platform) await context.platform.token.clear();
  currentToken = null; api = null; fetchImpl = null; demoMode = false; activeChannel = null; memberCache.clear();
  if (clearToken && typeof sessionStorage !== 'undefined') sessionStorage.removeItem('klatch.demo');
  state.session.value = null; state.groups.value = new Map(); state.chats.value = new Map(); state.threads.value = new Map();
  state.pinnedKeys.value = new Set(); state.readReceipts.value = new Map(); state.typing.value = new Map(); state.powerups.value = null;
  state.connection.value = 'offline'; state.activeKey.value = null;
  if (reason) showToast(reason, { kind: 'info' });
  events.emit('auth:changed', null);
}

function stopPresence() {
  if (window.__klatchPing) { clearInterval(window.__klatchPing); delete window.__klatchPing; }
}
export function syncPresence() {
  stopPresence();
  if (!state.session.value || !state.settings.value.showOnline || !api) return;
  const ping = () => { if (document.visibilityState === 'visible' && state.settings.value.showOnline && api) api.webPing().catch(() => {}); };
  ping();
  window.__klatchPing = setInterval(ping, 10 * 60 * 1000);
}

export async function openConversation(key) {
  const conversation = state.groups.value.get(key) || state.chats.value.get(key);
  if (!conversation) return;
  state.activeKey.value = key;
  if (!state.threads.value.has(key)) {
    replaceStateMap(state.threads, key, { items: [], count: 0, loadingOlder: true, reachedStart: false });
    const page = await fetchConversationPage(conversation);
    replaceStateMap(state.threads, key, { items: page.messages, count: page.count, loadingOlder: false, reachedStart: page.messages.length === 0 });
  }
  if (activeChannel) faye?.unsubscribe(activeChannel);
  activeChannel = conversation.kind === 'group' ? `/group/${conversation.id}` : dmChannel(state.session.value.me.id, conversation.id);
  faye?.subscribe(activeChannel);
  events.emit('conversation:opened', conversation);
  await markRead(key);
}
export async function loadOlder(key) {
  const conversation = state.groups.value.get(key) || state.chats.value.get(key), thread = state.threads.value.get(key);
  if (!conversation || !thread || thread.loadingOlder || thread.reachedStart) return;
  replaceStateMap(state.threads, key, { ...thread, loadingOlder: true });
  try {
    const beforeId = thread.items[0]?.id;
    const page = await fetchConversationPage(conversation, beforeId);
    const merged = [...new Map([...page.messages, ...thread.items].map((m) => [m.id, m])).values()].sort((a, b) => compareIds(a.id, b.id));
    replaceStateMap(state.threads, key, { items: merged, count: page.count, loadingOlder: false, reachedStart: !page.messages.length || merged.length >= page.count });
  } catch (error) { replaceStateMap(state.threads, key, { ...thread, loadingOlder: false }); showToast(error.message, { kind: 'error' }); }
}
export async function prepareSend(key, draft) {
  const conversation = state.groups.value.get(key) || state.chats.value.get(key);
  if (!conversation) throw new Error('Conversation is unavailable');
  const transformed = context?.applyBeforeSend ? await context.applyBeforeSend(draft, conversation) : draft;
  const message = { text: transformed.text || '', attachments: transformed.attachments || [] };
  const request = api.buildSendRequest(targetFor(conversation), { ...message, sourceGuid: crypto.randomUUID() });
  return { message, request };
}
export async function sendDraft(key, draft) {
  const conversation = state.groups.value.get(key) || state.chats.value.get(key);
  if (!conversation) throw new Error('Conversation is unavailable');
  const prepared = await prepareSend(key, draft);
  const requestBody = JSON.parse(prepared.request.body);
  const sourceGuid = requestBody.message?.source_guid || requestBody.direct_message?.source_guid;
  const optimistic = { ...normalizeMessage({ id: `local-${crypto.randomUUID()}`, source_guid: sourceGuid, user_id: state.session.value.me.id, name: state.session.value.me.name, group_id: conversation.kind === 'group' ? conversation.id : undefined, conversation_id: conversation.conversationId, text: prepared.message.text, attachments: prepared.message.attachments, created_at: new Date().toISOString() }, conversation.kind), pending: true };
  replaceStateMap(state.threads, key, { ...(state.threads.value.get(key) || { items: [], count: 0 }), items: [...(state.threads.value.get(key)?.items || []), optimistic] });
  try {
    const response = await api.sendMessage(targetFor(conversation), { ...prepared.message, sourceGuid });
    if (demoMode) faye?.publish(conversation.kind === 'group' ? `/group/${conversation.id}` : dmChannel(state.session.value.me.id, conversation.id), { type: conversation.kind === 'group' ? 'line.create' : 'direct_message.create', subject: response });
    const normalized = normalizeMessage(response, conversation.kind);
    replaceStateMap(state.threads, key, { ...state.threads.value.get(key), items: state.threads.value.get(key).items.map((item) => item.sourceGuid === normalized.sourceGuid ? normalized : item) });
    return normalized;
  } catch (error) {
    replaceStateMap(state.threads, key, { ...state.threads.value.get(key), items: state.threads.value.get(key).items.map((item) => item.id === optimistic.id ? { ...item, failed: true, error: error.message } : item) });
    showToast(error.message, { kind: 'error' });
    throw error;
  }
}
export function applyIncoming(frameData) {
  const type = frameData?.type || frameData?.event, raw = frameData?.data || frameData?.subject || frameData?.message || frameData;
  const kind = type === 'direct_message.create' ? 'dm' : 'group';
  if (type === 'line.create' || type === 'direct_message.create') {
    const message = normalizeMessage(raw, kind);
    const dmOtherId = String(message.senderId) === String(state.session.value?.me?.id) ? message.recipientId : message.senderId;
    const key = kind === 'group' ? `group:${message.groupId}` : [...state.chats.value.values()].find((c) => c.conversationId === message.conversationId || String(c.id) === String(dmOtherId))?.key;
    if (!key) return;
    const thread = state.threads.value.get(key);
    if (thread) {
      const items = [...new Map([...thread.items, message].map((m) => [m.id, m])).values()].sort((a, b) => compareIds(a.id, b.id));
      const patched = message.system ? applySystemEvent(items, message.raw) : null;
      replaceStateMap(state.threads, key, { ...thread, items });
      if (patched) events.emit('message:updated', { message: patched, conversation: state.groups.value.get(key) || state.chats.value.get(key), key });
    }
    const list = kind === 'group' ? state.groups : state.chats;
    const conv = list.value.get(key);
    if (conv) replaceStateMap(list, key, { ...conv, lastMessage: message });
    events.emit('message:new', { message, conversation: conv, key });
  } else if (['message.deleted', 'message.update', 'message.pinned'].includes(type)) {
    for (const [key, thread] of state.threads.value) {
      const patched = applySystemEvent(thread.items, raw);
      if (patched) {
        replaceStateMap(state.threads, key, { ...thread, items: thread.items.map((item) => item.id === patched.id ? patched : item) });
        events.emit('message:updated', { message: patched, conversation: state.groups.value.get(key) || state.chats.value.get(key), key });
      }
    }
  } else if (type === 'like.create') {
    const subject = raw.subject || raw;
    const targetId = subject.id;
    for (const [key, thread] of state.threads.value) if (thread.items.some((m) => m.id === targetId)) replaceStateMap(state.threads, key, { ...thread, items: thread.items.map((m) => m.id === targetId ? { ...m, reactions: subject.reactions || [] } : m) });
  } else if (type === 'typing') {
    const { conversation_id, user_id, started } = raw;
    if (String(user_id) === String(state.session.value?.me?.id)) return;
    const current = new Map(state.typing.value.get(conversation_id) || []);
    const startedAt = typeof started === 'number' ? started : Date.parse(started || '') || Date.now();
    const expiresAt = startedAt + 5000;
    current.set(String(user_id), expiresAt);
    replaceStateMap(state.typing, conversation_id, current);
    setTimeout(() => {
      if (Date.now() < expiresAt) return;
      const latest = new Map(state.typing.value.get(conversation_id) || []);
      if (latest.get(String(user_id)) === expiresAt) { latest.delete(String(user_id)); replaceStateMap(state.typing, conversation_id, latest); }
    }, Math.max(0, expiresAt - Date.now()));
  } else if (type === 'read_receipt.create') {
    const receipt = raw.read_receipt || raw;
    replaceStateMap(state.readReceipts, receipt.conversation_id, receipt.last_read_message_id);
    for (const [key, thread] of state.threads.value) {
      const conversation = state.groups.value.get(key) || state.chats.value.get(key);
      if (conversation?.conversationId === receipt.conversation_id && conversation.kind === 'dm') replaceStateMap(state.threads, key, { ...thread, seen: receipt.last_read_message_id });
    }
  }
}
export function markRead(key) {
  clearTimeout(readTimer);
  readTimer = setTimeout(async () => {
    const conv = state.groups.value.get(key) || state.chats.value.get(key), newest = state.threads.value.get(key)?.items.at(-1);
    if (!conv || !newest || !api) return;
    try { await api.markRead(conv.conversationId, newest.id); if (conv.kind === 'dm' && state.settings.value.sendReadReceipts) await api.sendReadReceipt(conv.conversationId); } catch (error) { showToast(error.message, { kind: 'error' }); }
  }, 1000);
}
export function sendTyping(key) {
  const now = Date.now();
  if (now - (typingSent.get(key) || 0) < 3000) return;
  const conversation = state.groups.value.get(key) || state.chats.value.get(key);
  if (!conversation || !faye) return;
  typingSent.set(key, now);
  faye.publish('/typing', { conversation_id: conversation.conversationId, user_id: state.session.value?.me?.id, started: new Date(now).toISOString() });
}
export async function resync() {
  if (!api || !state.session.value) return;
  try {
    const [groupsRaw, chatsRaw, receiptsRaw] = await Promise.all([api.getAllGroups(), api.getAllChats(), api.getReadReceipts()]);
    state.groups.value = new Map((groupsRaw?.groups || groupsRaw || []).map((g) => { const v = normalizeConversation(g, normalizeGroup(g)); return [v.key, v]; }));
    state.chats.value = new Map((chatsRaw?.chats || chatsRaw || []).map((c) => { const v = normalizeConversation(c, normalizeChat(c, state.session.value.me.id)); return [v.key, v]; }));
    state.readReceipts.value = new Map((receiptsRaw?.receipts || []).map((r) => [r.conversation_id, r.last_read_message_id]));
    if (state.activeKey.value) await refreshConversation(state.activeKey.value);
  } catch (error) { showToast(error.message, { kind: 'error' }); }
}
export async function refreshConversation(key) {
  const conv = state.groups.value.get(key) || state.chats.value.get(key);
  if (!conv) return;
  const page = await fetchConversationPage(conv, undefined, 50);
  mergeMessages(key, page.messages, page.count);
}
export async function getMembers(groupId, { force = false } = {}) {
  if (!force && memberCache.has(groupId)) return memberCache.get(groupId);
  const raw = await api.getGroup(groupId);
  const members = (raw?.members || []).map((m) => ({ membershipId: m.id || m.membership_id, userId: m.user_id, nickname: m.nickname, imageUrl: m.image_url, roles: m.roles || [] }));
  memberCache.set(groupId, members);
  return members;
}

export const services = { bootstrap, signOut, syncPresence, openConversation, loadOlder, sendDraft, prepareSend, applyIncoming, markRead, sendTyping, resync, refreshConversation, getMembers, transport, events, toast: (...args) => showToast(...args) };
