import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';
import { conversationKey, dmConversationId } from '../../lib/ids.js';

function ContactProfile({ ctx, user, close }) {
  const [profile, setProfile] = useState(user), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { ctx.api.getUser(user.id).then(value => setProfile(value?.user ?? value)).catch(e => setError(e.message)); }, [user.id]);
  const startMessage = () => { const meId = String(ctx.state.session.value?.me?.id); const id = String(profile.id ?? user.id); const key = conversationKey('dm', id); if (!ctx.state.chats.value.has(key)) { const chat = { key, kind: 'dm', id, conversationId: dmConversationId(meId, id), name: profile.name || user.name, imageUrl: profile.image_url || user.image_url || null, membersCount: 2, muted: false, lastMessage: null, raw: profile }; ctx.state.chats.value = new Map(ctx.state.chats.value).set(key, chat); ctx.state.threads.value = new Map(ctx.state.threads.value).set(key, { items: [], count: 0, loadingOlder: false, reachedStart: false }); } ctx.services.openConversation(key).catch(e => ctx.toast(e.message, { kind: 'error' })); close(); };
  const block = async () => { setBusy(true); setError(''); try { await ctx.api.blockUser(ctx.state.session.value.me.id, profile.id ?? user.id); ctx.toast('User blocked', { kind: 'success' }); close(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const copy = async () => { const id = profile.id ?? user.id; await navigator.clipboard.writeText(String(id)); ctx.toast('User ID copied', { kind: 'success' }); };
  return html`<div class="plugin-dialog"><div class="plugin-profile-head"><img class="avatar" src=${profile.image_url || user.image_url || ''} alt=""/><div><h2>${profile.name || user.name}</h2><p>${profile.bio || ''}</p></div></div>${error && html`<p class="form-error">${error}</p>`}<p>${profile.email || ''}</p><div class="plugin-row"><button class="button primary" onClick=${startMessage}>Message</button><button class="button secondary" disabled=${busy} onClick=${block}>Block</button><button class="button secondary" onClick=${copy}>Copy ID</button></div><h3>Shared groups</h3>${(profile.shared_groups || profile.groups || []).map(group => html`<p>${group.name || group.id}</p>`)}${!(profile.shared_groups || profile.groups || []).length && html`<p>No shared groups listed.</p>`}</div>`;
}
function Contacts({ ctx }) {
  const [contacts, setContacts] = useState([]), [query, setQuery] = useState(''), [error, setError] = useState('');
  useEffect(() => { ctx.api.getRelationships().then(value => { const data = value?.relationships ?? value?.users ?? value ?? []; setContacts(Array.isArray(data) ? data.map(item => { const user = item.user ?? item; return { ...item, ...user, id: String(user.id ?? user.user_id ?? item.user_id ?? ''), image_url: user.image_url ?? item.image_url }; }).filter(user => user.id) : []); }).catch(e => setError(e.message)); }, []);
  const openProfile = user => ctx.ui.dialog(ContactProfile, { ctx, user }).catch(() => {});
  const filtered = contacts.filter(user => (user.name || '').toLowerCase().includes(query.toLowerCase()));
  return html`<section class="plugin-sidebar-section"><details><summary>＋ New direct message</summary><input aria-label="Search contacts" placeholder="Search people" value=${query} onInput=${e => setQuery(e.currentTarget.value)}/>${error && html`<p class="form-error">${error}</p>`}<div class="plugin-contact-list">${filtered.map(user => html`<button class="plugin-row" onClick=${() => openProfile(user)}><img class="avatar small" src=${user.image_url || ''} alt=""/><span>${user.name || user.id}</span></button>`)}</div></details></section>`;
}
export default definePlugin({ id: 'contacts', name: 'Contacts', setup(ctx) {
  const offSidebar = ctx.ui.sidebarSection({ id: 'new-direct-message', order: 10, Component: () => html`<${Contacts} ctx=${ctx}/>` });
  const openProfile = user => ctx.ui.dialog(ContactProfile, { ctx, user: { id: user.userId ?? user.id, name: user.name, image_url: user.avatarUrl ?? user.image_url } }).catch(() => {});
  const offProfile = ctx.ui.messageAction({ id: 'contact-profile', label: 'View profile', order: 80, when: message => Boolean(message.senderId), run: message => openProfile({ userId: message.senderId, name: message.name, avatarUrl: message.avatarUrl }) });
  const offAvatar = ctx.ui.avatarAction({ id: 'contact-profile-avatar', open: openProfile });
  return () => { offAvatar(); offProfile(); offSidebar(); };
} });
