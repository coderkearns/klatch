import { definePlugin } from '../../app/plugins.js';
import { html, signal, useState } from '../../app/ui/h.js';
import { scheduledPending } from '../../app/state.js';
import { createJob, reschedule } from '../../lib/schedule.js';
import { createPageRunner } from './runner-page.js';
import { createDesktopRunner } from './runner-desktop.js';

const jobsSignal = signal([]);
const localDateTime = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const fromLocalDateTime = (value) => new Date(value).getTime();
const nowInput = (offset) => localDateTime(new Date(Date.now() + offset));

function ScheduleDialog({ ctx, composer, close }) {
  const [when, setWhen] = useState(nowInput(60_000));
  const [saving, setSaving] = useState(false);
  const conversation = composer.conversation;
  const draft = composer.draft.value;
  const choose = (date) => setWhen(localDateTime(date));
  const submit = async () => {
    const sendAt = fromLocalDateTime(when);
    if (!Number.isFinite(sendAt) || sendAt < Date.now() + 60_000) { ctx.toast('Choose a time at least one minute from now.', { kind: 'error' }); return; }
    if (saving) return;
    if (composer.pendingUploads > 0) { ctx.toast('Wait for uploads to finish before scheduling.', { kind: 'error' }); return; }
    setSaving(true);
    try {
      const prepared = await ctx.services.prepareSend(conversation.key, { ...draft, text: draft.text || '', attachments: [...(draft.attachments || [])] });
      const job = createJob({ conversation, message: prepared.message, request: prepared.request, sendAt });
      await runner.put(job);
      composer.clear();
      ctx.toast(`Scheduled for ${new Date(sendAt).toLocaleString()}`, { kind: 'success' });
      close(true);
    } catch (error) { ctx.toast(error.message, { kind: 'error' }); }
    finally { setSaving(false); }
  };
  const tonight = new Date(); tonight.setHours(20, 0, 0, 0);
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(9, 0, 0, 0);
  const monday = new Date(); monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7)); monday.setHours(9, 0, 0, 0);
  return html`<div class="scheduled-dialog"><h2>Schedule message</h2><p class="muted">${conversation.name}</p><p>${draft.text || (draft.attachments?.length ? 'Attachment' : 'Empty message')}</p>
    <label>Send at <input type="datetime-local" min=${nowInput(60_000)} value=${when} onInput=${(event) => setWhen(event.currentTarget.value)} /></label>
    <div class="composer-tools"><button class="button secondary" onClick=${() => choose(new Date(Date.now() + 3_600_000))}>In 1 hour</button>${Date.now() < tonight.getTime() - 30 * 60_000 && html`<button class="button secondary" onClick=${() => choose(tonight)}>Tonight 8:00 PM</button>`}<button class="button secondary" onClick=${() => choose(tomorrow)}>Tomorrow 9:00 AM</button><button class="button secondary" onClick=${() => choose(monday)}>Monday 9:00 AM</button></div>
    <p class="muted">${ctx.platform.kind === 'desktop' ? 'Klatch keeps running in the tray to send this.' : "Klatch must be open on this device at that time. If it isn't, the message waits and you'll be asked when you come back."}</p>
    <div class="dialog-actions"><button class="button secondary" onClick=${() => close(null)}>Cancel</button><button class="button" disabled=${saving || composer.pendingUploads > 0 || (!draft.text?.trim() && !draft.attachments?.length)} onClick=${submit}>Schedule</button></div></div>`;
}

function EditDialog({ ctx, job, close }) {
  const [text, setText] = useState(job.message.text || '');
  const [when, setWhen] = useState(localDateTime(new Date(job.sendAt)));
  const save = async () => {
    const sendAt = fromLocalDateTime(when);
    if (!Number.isFinite(sendAt) || sendAt < Date.now()) { ctx.toast('Choose a future time.', { kind: 'error' }); return; }
    try {
      const prepared = await ctx.services.prepareSend(job.conversation.key, { text, attachments: job.message.attachments || [] });
      await runner.put({ ...job, sendAt, status: 'pending', attempts: 0, nextAttemptAt: null, lastError: null, sentAt: null, sentMessageId: null, message: prepared.message, request: prepared.request });
      close(true);
    } catch (error) { ctx.toast(error.message, { kind: 'error' }); }
  };
  return html`<div class="scheduled-dialog"><h2>Edit scheduled message</h2><textarea value=${text} onInput=${(event) => setText(event.currentTarget.value)} maxlength="1000"></textarea><label>Send at <input type="datetime-local" min=${nowInput(0)} value=${when} onInput=${(event) => setWhen(event.currentTarget.value)} /></label><div class="dialog-actions"><button class="button secondary" onClick=${() => close(null)}>Cancel</button><button class="button" onClick=${save}>Save</button></div></div>`;
}

function ScheduleList({ ctx, filterKey, highlightId, close }) {
  const jobs = jobsSignal.value.filter((job) => !filterKey || job.conversation.key === filterKey);
  const grouped = ['missed', 'failed', 'pending', 'sending', 'sent'];
  const act = async (job, action) => {
    if (action === 'delete') await runner.remove(job.id);
    if (action === 'send') await runner.put(reschedule(job, Date.now()));
    if (action === 'retry') await runner.put(reschedule(job, Date.now()));
    if (action === 'edit') ctx.ui.dialog(EditDialog, { ctx, job });
  };
  return html`<div class="scheduled-list"><h2>Scheduled messages</h2>${grouped.map((status) => { const list = jobs.filter((job) => job.status === status).sort((a, b) => status === 'sent' ? b.sentAt - a.sentAt : a.sendAt - b.sendAt).slice(0, status === 'sent' ? 20 : undefined); return list.length ? html`<section><h3>${status[0].toUpperCase()}${status.slice(1)}</h3>${list.map((job) => html`<article class=${`scheduled-job ${job.id === highlightId ? 'highlight' : ''}`}><strong>${job.conversation.name}</strong><time>${new Date(job.sendAt).toLocaleString()}</time><p>${job.message.text || 'Attachment'}</p>${job.lastError && html`<p class="error-text">${job.lastError}</p>`}<div class="composer-tools">${['pending', 'failed', 'missed'].includes(job.status) && html`<button onClick=${() => act(job, 'edit')}>Edit</button>`}${['failed', 'missed'].includes(job.status) && html`<button onClick=${() => act(job, 'retry')}>Retry</button>`}${['pending', 'failed', 'missed'].includes(job.status) && html`<button onClick=${() => act(job, 'send')}>Send now</button>`}${job.status !== 'sent' && html`<button onClick=${() => act(job, 'delete')}>Delete</button>`}</div></article>`)}</section>` : null; })}${jobs.length === 0 && html`<p class="muted">No scheduled messages.</p>`}<div class="dialog-actions"><button class="button secondary" onClick=${() => close?.()}>Close</button></div></div>`;
}

let runner;
export default definePlugin({
  id: 'scheduler', name: 'Scheduled messages', description: 'Schedule messages on this device',
  setup(ctx) {
    let runnerCleanup;
    const update = (jobs) => {
      const previous = jobsSignal.value;
      jobsSignal.value = jobs;
      scheduledPending.value = jobs.filter((job) => job.status === 'pending' || job.status === 'sending').length;
      if (previous.length === 0) {
        const missed = jobs.filter((job) => job.status === 'missed').length;
        if (missed) ctx.toast(`${missed} scheduled messages were missed`, { kind: 'info' });
      }
    };
    const stopRunner = () => {
      runnerCleanup?.();
      runnerCleanup = null;
      runner?.stop?.();
      runner = null;
    };
    const startRunner = (session) => {
      stopRunner();
      if (!session) {
        update([]);
        return;
      }
      runner = ctx.platform.kind === 'desktop' && !session.demo ? createDesktopRunner(ctx, update) : createPageRunner(ctx, update);
      const started = runner.start();
      if (typeof started === 'function') runnerCleanup = started;
      else Promise.resolve(started).catch((error) => ctx.toast(error.message, { kind: 'error' }));
    };
    const offAuth = ctx.events.on('auth:changed', startRunner);
    if (ctx.state.session.value) startRunner(ctx.state.session.value);
    const openList = (options = {}) => ctx.ui.dialog(ScheduleList, { ctx, ...options });
    ctx.ui.composerSendOption({ id: 'schedule-send-option', label: 'Schedule…', icon: '◷', run: (composer) => ctx.ui.dialog(ScheduleDialog, { ctx, composer }) });
    ctx.ui.composerAction({ id: 'schedule-action', label: 'Schedule', icon: '◷', run: (composer) => ctx.ui.dialog(ScheduleDialog, { ctx, composer }) });
    ctx.ui.conversationBanner({ id: 'scheduled-banner', order: 50, Component: ({ conversation }) => {
      const count = jobsSignal.value.filter((job) => job.conversation.key === conversation.key && ['pending', 'sending', 'missed', 'failed'].includes(job.status)).length;
      return count ? html`<button class="conversation-banner" onClick=${() => openList({ filterKey: conversation.key })}>${count} scheduled message${count === 1 ? '' : 's'}</button>` : null;
    } });
    ctx.ui.sidebarSection({ id: 'scheduled-sidebar', order: 90, Component: () => {
      const count = jobsSignal.value.filter((job) => ['pending', 'sending'].includes(job.status)).length;
      const missed = jobsSignal.value.some((job) => job.status === 'missed');
      return html`<button class="sidebar-section-button" onClick=${() => openList()}><span>◷ Scheduled${missed ? ' · Missed' : ''}</span><span class="count-badge">${count}</span></button>`;
    } });
    const offOpen = ctx.events.on('scheduler:open', ({ id } = {}) => openList({ highlightId: id }));
    return () => { offOpen(); offAuth(); stopRunner(); };
  },
});
