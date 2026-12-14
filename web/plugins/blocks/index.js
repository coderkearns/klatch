import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';

function BlockedUsers({ ctx }) {
  const [users, setUsers] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(null);
  const load = async () => { const value = await ctx.api.getBlocks(ctx.state.session.value?.me?.id); const data = value?.blocks ?? value?.users ?? value ?? []; setUsers(Array.isArray(data) ? data : []); };
  useEffect(() => { load().catch(e => setError(e.message)); }, []);
  const unblock = async user => { setBusy(String(user.id ?? user.user_id)); setError(''); try { await ctx.api.unblockUser(ctx.state.session.value.me.id, user.id ?? user.user_id); await load(); } catch (e) { setError(e.message); } finally { setBusy(null); } };
  return html`<section class="plugin-panel"><h2>Blocked users</h2>${error && html`<p class="form-error" role="alert">${error}</p>`}${users.map(user => html`<div class="plugin-row"><img class="avatar small" src=${user.image_url || ''} alt=""/><span>${user.name || user.user?.name || user.user_id || user.id}</span><button class="button secondary" disabled=${busy === String(user.id ?? user.user_id)} onClick=${() => unblock(user)}>Unblock</button></div>`)}${!users.length && !error && html`<p>No blocked users.</p>`}</section>`;
}
export default definePlugin({ id: 'blocks', name: 'Blocked users', setup(ctx) { return ctx.ui.settingsPanel({ id: 'blocked-users', title: 'Blocked users', order: 80, Component: () => html`<${BlockedUsers} ctx=${ctx}/>` }); } });
