import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';

function FormerGroups({ ctx, close }) {
  const [items, setItems] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { ctx.api.getFormerGroups().then(value => { const data = value?.groups ?? value?.former_groups ?? value ?? []; setItems(Array.isArray(data) ? data : []); }).catch(e => setError(e.message)); }, []);
  const rejoin = async group => { setBusy(true); setError(''); try { await ctx.api.rejoinGroup(group.id); await ctx.services.resync(); close(true); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return html`<div class="plugin-dialog"><h2>Former groups</h2>${error && html`<p class="form-error">${error}</p>`}${items.map(group => html`<div class="plugin-row"><strong>${group.name || 'Group'}</strong><button class="button secondary" disabled=${busy} onClick=${() => rejoin(group)}>Rejoin</button></div>`)}${!items.length && !error && html`<p>Loading former groups…</p>`}</div>`;
}
function GroupMenu({ ctx }) {
  const [open, setOpen] = useState(false), [error, setError] = useState('');
  const act = async fn => { setError(''); try { await fn(); } catch (e) { setError(e.message); ctx.toast(e.message, { kind: 'error' }); } };
  const create = () => { const name = window.prompt('New group name'); if (!name?.trim()) return; const description = window.prompt('Description (optional)') || ''; act(async () => { await ctx.api.createGroup({ name: name.trim(), description }); await ctx.services.resync(); ctx.toast('Group created', { kind: 'success' }); }); };
  const join = () => { const url = window.prompt('Paste a GroupMe invite link'); if (!url) return; let match; try { match = new URL(url); } catch {} const parts = match?.pathname.match(/^\/join_group\/([^/]+)\/([^/]+)/); if (!match || match.protocol !== 'https:' || match.hostname !== 'groupme.com' || !parts) { setError('Enter a valid https://groupme.com/join_group/<id>/<token> link'); return; } act(async () => { await ctx.api.joinGroup(decodeURIComponent(parts[1]), decodeURIComponent(parts[2])); await ctx.services.resync(); ctx.toast('Joined group', { kind: 'success' }); }); };
  const former = () => ctx.ui.dialog(FormerGroups, { ctx }).catch(() => {});
  return html`<section class="plugin-sidebar-section"><button class="plugin-section-trigger" onClick=${() => setOpen(!open)}>＋ Groups <span>⌄</span></button>${open && html`<div class="plugin-menu"><button onClick=${create}>New group</button><button onClick=${join}>Join with link</button><button onClick=${former}>Former groups</button></div>`}${error && html`<p class="form-error">${error}</p>`}</section>`;
}
export default definePlugin({ id: 'groups', name: 'Groups', setup(ctx) { return ctx.ui.sidebarSection({ id: 'groups-actions', order: 20, Component: () => html`<${GroupMenu} ctx=${ctx}/>` }); } });
