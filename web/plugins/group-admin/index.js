import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';
import { isSafeUrl } from '../../lib/text.js';

const unwrap = value => value?.response ?? value?.payload ?? value;
const userIdOf = member => String(member.user_id ?? member.user?.id ?? '');
const membershipIdOf = member => member.membership_id ?? member.id;
const hasRole = (member, role) => [...(member.roles ?? []), ...(member.role ? [member.role] : [])].map(value => String(value).toLowerCase()).includes(role);

function Details({ conversation, ctx }) {
  const [group, setGroup] = useState(conversation.raw || {}), [members, setMembers] = useState([]), [topics, setTopics] = useState([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [nickname, setNickname] = useState('');
  const meId = String(ctx.state.session.value?.me?.id ?? '');
  const myMember = members.find(member => userIdOf(member) === meId);
  const admin = Boolean(myMember && (hasRole(myMember, 'admin') || hasRole(myMember, 'owner')));
  const owner = Boolean(myMember && hasRole(myMember, 'owner')) || String(group.owner_id) === meId;
  const run = async (action, success) => { setBusy(true); setError(''); try { await action(); if (success) ctx.toast(success, { kind: 'success' }); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const refresh = async () => { const response = unwrap(await ctx.api.getGroup(conversation.id)); const data = response?.group ?? response; setGroup(data || {}); setMembers(data?.members || []); };
  useEffect(() => { refresh().catch(e => setError(e.message)); ctx.api.getSubgroups(conversation.id).then(value => { const data = unwrap(value); const list = data?.subgroups ?? data?.groups ?? data ?? []; setTopics(Array.isArray(list) ? list : []); }).catch(() => {}); }, [conversation.id]);
  const copy = async value => { if (!value) return; await navigator.clipboard.writeText(value); ctx.toast('Copied to clipboard', { kind: 'success' }); };
  const editDetails = async () => {
    const name = window.prompt('Group name', group.name || ''); if (name === null) return;
    const description = window.prompt('Description', group.description || ''); if (description === null) return;
    await run(async () => { await ctx.api.updateGroup(conversation.id, { name, description }); await refresh(); }, 'Group updated');
  };
  const changeAvatar = async event => { const input = event.currentTarget; const file = input.files?.[0]; if (!file) return; await run(async () => { const url = await ctx.api.uploadImage(file); await ctx.api.updateGroup(conversation.id, { image_url: url }); await refresh(); }, 'Avatar updated'); input.value = ''; };
  const addMembers = async () => { const entry = window.prompt('Phone number or email address'); if (!entry?.trim()) return; const value = entry.trim(); const member = value.includes('@') ? { email: value } : { phone_number: value }; await run(async () => { try { const result = unwrap(await ctx.api.addMembers(conversation.id, [member])); if (result?.results_id) { const status = unwrap(await ctx.api.getMemberResults(conversation.id, result.results_id)); if (status?.error) throw new Error(status.error); } await refresh(); } catch (error) { throw new Error(`GroupMe rejected this request: ${error.message}`); } }, 'Member request sent'); };
  const changeRole = member => { const current = hasRole(member, 'admin') ? 'admin' : 'member'; const role = window.prompt(`Role for ${member.nickname || member.name || userIdOf(member)} (admin or member)`, current); if (!['admin', 'member'].includes(role)) return; run(async () => { await ctx.api.setMemberRole(conversation.id, membershipIdOf(member), role); await refresh(); }, 'Role updated'); };
  const remove = member => { if (!window.confirm(`Remove ${member.nickname || member.name || 'this member'} from the group?`)) return; run(async () => { await ctx.api.removeMember(conversation.id, membershipIdOf(member)); await refresh(); }, 'Member removed'); };
  return html`<div class="plugin-panel group-details">
    ${error && html`<p class="form-error" role="alert">${error}</p>`}
    <div class="plugin-row"><img class="avatar" src=${group.image_url || conversation.imageUrl || ''} alt=""/><div><strong>${group.name || conversation.name}</strong><p>${group.description || 'No description'}</p></div>${admin && html`<button class="button secondary" disabled=${busy} onClick=${editDetails}>Edit</button>`}</div>
    ${admin && html`<label class="plugin-field">Change group avatar<input type="file" accept="image/*" onChange=${changeAvatar}/></label>`}
    <div class="plugin-row"><span>Share link</span><button class="button secondary" onClick=${() => copy(group.share_url)}>Copy</button></div>${group.share_url && html`<p>${isSafeUrl(group.share_url) ? html`<a href=${group.share_url} target="_blank" rel="noreferrer">${group.share_url}</a>` : group.share_url}</p>`}${ctx.api.qrUrl(group) && html`<img class="group-qr" src=${ctx.api.qrUrl(group)} alt="Group invite QR code"/>`}
    <h3>Members (${members.length})</h3><div class="plugin-list">${members.map(member => html`<div class="plugin-row"><img class="avatar small" src=${member.image_url || member.user?.image_url || ''} alt=""/><span>${member.nickname || member.name || member.user?.name || userIdOf(member)} ${member.roles?.length ? html`<small>${member.roles.join(', ')}</small>` : ''}</span>${admin && userIdOf(member) !== meId && html`<button onClick=${() => changeRole(member)}>Role</button><button onClick=${() => remove(member)}>Remove</button>`}</div>`)}</div>
    ${admin && html`<button class="button secondary" onClick=${addMembers}>Add members</button>`}
    ${myMember && html`<form onSubmit=${e => { e.preventDefault(); run(async () => { await ctx.api.updateMyNickname(conversation.id, nickname); await refresh(); }, 'Nickname updated'); }}><label>My nickname<input value=${nickname || myMember.nickname || ''} onInput=${e => setNickname(e.currentTarget.value)} /></label><button class="button secondary">Save nickname</button></form>`}
    <h3>Notifications</h3>${group.muted_until != null ? html`<button onClick=${() => run(async () => { await ctx.api.unmuteGroup(conversation.id); await refresh(); }, 'Group unmuted')}>Unmute</button>` : html`<select onChange=${e => { const value = e.currentTarget.value; if (value) run(async () => { await ctx.api.muteGroup(conversation.id, value === 'forever' ? null : Number(value)); await refresh(); }, 'Group muted'); }}><option value="">Mute group…</option><option value="60">1 hour</option><option value="480">8 hours</option><option value="1440">1 day</option><option value="forever">Forever</option></select>`}
    ${topics.length > 0 && html`<h3>Topics</h3>${topics.map(topic => html`<div class="plugin-row"><strong>${topic.name || topic.topic || 'Topic'}</strong><span>${topic.description || topic.last_message?.text || ''}</span></div>`)}`}
    <h3>Membership</h3><button class="button secondary" onClick=${() => { if (window.confirm('Leave this group?')) run(async () => { await ctx.api.leaveGroup(conversation.id, membershipIdOf(myMember)); }, 'You left the group'); }}>Leave group</button>
    ${owner && html`<button class="button secondary" onClick=${() => { const id = window.prompt('New owner user ID'); if (id) run(() => ctx.api.changeOwner(conversation.id, id), 'Ownership transferred'); }}>Transfer ownership</button><button class="button danger" onClick=${() => { if (window.confirm('Delete this group for everyone?')) run(() => ctx.api.destroyGroup(conversation.id), 'Group deleted'); }}>Delete group</button>`}
  </div>`;
}
export default definePlugin({ id: 'group-admin', name: 'Group administration', setup(ctx) { return ctx.ui.conversationPanel({ id: 'group-details', title: 'Details', icon: 'ⓘ', when: conversation => conversation.kind === 'group', Component: props => html`<${Details} ...${props} ctx=${ctx}/>` }); } });
