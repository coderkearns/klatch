import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';
import { toIsoWithOffset } from './time.js';
import { session } from '../../app/state.js';

function EventDialog({ close, create }) {
  const local = (date) => { const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  const [name, setName] = useState(''), [description, setDescription] = useState(''), [allDay, setAllDay] = useState(false), [start, setStart] = useState(local(new Date(Date.now() + 3600000))), [end, setEnd] = useState(local(new Date(Date.now() + 7200000))), [error, setError] = useState('');
  return html`<form class="dialog-card" onSubmit=${async (e) => { e.preventDefault(); try { await create({ name, description, isAllDay: allDay, startAt: toIsoWithOffset(new Date(start)), endAt: toIsoWithOffset(new Date(end)), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }); close(true); } catch (err) { setError(err.message); } }}><h2>Create an event</h2><label>Name<input value=${name} onInput=${(e) => setName(e.currentTarget.value)} required /></label><label>Description<textarea value=${description} onInput=${(e) => setDescription(e.currentTarget.value)} /></label><label><input type="checkbox" checked=${allDay} onChange=${(e) => setAllDay(e.currentTarget.checked)} /> All day</label><label>Starts<input type="datetime-local" value=${start} onInput=${(e) => setStart(e.currentTarget.value)} required /></label><label>Ends<input type="datetime-local" value=${end} onInput=${(e) => setEnd(e.currentTarget.value)} required /></label>${error && html`<p class="form-error">${error}</p>`}<button class="button primary">Create event</button><button type="button" class="button secondary" onClick=${() => close(false)}>Cancel</button></form>`;
}
function EventCard({ attachment, conversation, ctx }) {
  const [event, setEvent] = useState(null), [error, setError] = useState('');
  const reload = () => ctx.api.getEvent(conversation.conversationId, attachment.event_id || attachment.id).then(setEvent).catch((e) => setError(e.message));
  useEffect(() => { reload(); }, [conversation.conversationId, attachment.event_id, attachment.id]);
  const date = (value) => value && new Date(value).toLocaleString();
  const counts = ['going', 'not_going', 'maybe'].map((key) => [key, Array.isArray(event?.[key]) ? event[key].length : 0]);
  return html`<section class="event-card"><h3>${event?.name || attachment.name || 'Event'}</h3>${event?.description && html`<p>${event.description}</p>`}<p>${date(event?.start_at || event?.startAt)}${(event?.end_at || event?.endAt) ? ` – ${date(event.end_at || event.endAt)}` : ''}</p><p>${counts.map(([key, count]) => `${key.replace('_', ' ')} ${count}`).join(' · ')}</p>${event && html`<div><button class="button secondary" onClick=${async () => { try { await ctx.api.rsvpEvent(conversation.conversationId, event.id, true); await reload(); } catch (e) { ctx.toast(e.message, { kind: 'error' }); } }}>Going</button><button class="button secondary" onClick=${async () => { try { await ctx.api.rsvpEvent(conversation.conversationId, event.id, false); await reload(); } catch (e) { ctx.toast(e.message, { kind: 'error' }); } }}>Not going</button><button class="button secondary" onClick=${async () => { try { await ctx.api.withdrawRsvp(conversation.conversationId, event.id); await reload(); } catch (e) { ctx.toast(e.message, { kind: 'error' }); } }}>Withdraw</button></div>`}${error && html`<p>${error}</p>`}</section>`;
}
function EventsPanel({ conversation, ctx }) {
  const [items, setItems] = useState([]), [error, setError] = useState('');
  const load = () => ctx.api.listEvents(conversation.conversationId, { endAt: toIsoWithOffset(new Date()) }).then((data) => setItems(data?.events || data || [])).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [conversation.conversationId]);
  return html`<div class="panel-content">${error && html`<p>${error}</p>`}${items.map((event) => html`<article><strong>${event.name}</strong><p>${event.start_at ? new Date(event.start_at).toLocaleString() : ''}</p>${String(event.user_id ?? event.creator_id ?? '') === String(session.value?.me?.id ?? '') && html`<button class="button secondary" onClick=${async () => { if (!confirm('Delete this event?')) return; try { await ctx.api.deleteEvent(conversation.conversationId, event.id); await load(); } catch (e) { ctx.toast(e.message, { kind: 'error' }); } }}>Delete</button>`}</article>`)}</div>`;
}
export default definePlugin({ id: 'events', name: 'Events', setup(ctx) {
  ctx.ui.composerAction({ id: 'create-event', label: 'Event', icon: '▦', when: (c) => c.kind === 'group', run(composer) { ctx.ui.dialog(({ close }) => html`<${EventDialog} close=${close} create=${async (data) => { await ctx.api.createEvent(composer.conversation.conversationId, data); await ctx.services.refreshConversation(composer.conversation.key); }} />`); } });
  ctx.ui.attachmentRenderer('event', ({ attachment, conversation }) => html`<${EventCard} attachment=${attachment} conversation=${conversation} ctx=${ctx} />`);
  ctx.ui.conversationPanel({ id: 'events', title: 'Events', icon: '▦', when: (c) => c.kind === 'group', Component: ({ conversation }) => html`<${EventsPanel} conversation=${conversation} ctx=${ctx} />` });
} });
