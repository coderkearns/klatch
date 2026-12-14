import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';

function PollDialog({ close, create }) {
  const [question, setQuestion] = useState(''), [options, setOptions] = useState(['', '']), [expiry, setExpiry] = useState(86400), [anonymous, setAnonymous] = useState(false), [multi, setMulti] = useState(false), [error, setError] = useState('');
  return html`<form class="dialog-card" onSubmit=${async (e) => { e.preventDefault(); const values = options.map((x) => x.trim()).filter(Boolean); if (!question.trim() || values.length < 2 || values.length > 10) { setError('Enter a question and 2–10 options.'); return; } try { await create({ subject: question.trim(), options: values, expiration: expiry, visibility: anonymous ? 'anonymous' : 'public', type: multi ? 'multi' : 'single' }); close(true); } catch (err) { setError(err.message); } }}><h2>Create a poll</h2><label>Question<input value=${question} onInput=${(e) => setQuestion(e.currentTarget.value)} required /></label>${options.map((value, i) => html`<label>Option ${i + 1}<input value=${value} onInput=${(e) => setOptions(options.map((x, n) => n === i ? e.currentTarget.value : x))} /></label>`)}<button type="button" class="button secondary" disabled=${options.length >= 10} onClick=${() => setOptions([...options, ''])}>Add option</button><label>Expires<select value=${expiry} onChange=${(e) => setExpiry(Number(e.currentTarget.value))}><option value="3600">1 hour</option><option value="86400">1 day</option><option value="259200">3 days</option><option value="604800">1 week</option></select></label><label><input type="checkbox" checked=${anonymous} onChange=${(e) => setAnonymous(e.currentTarget.checked)} /> Anonymous</label><label><input type="checkbox" checked=${multi} onChange=${(e) => setMulti(e.currentTarget.checked)} /> Allow multiple answers</label>${error && html`<p class="form-error">${error}</p>`}<button class="button primary">Create poll</button><button type="button" class="button secondary" onClick=${() => close(false)}>Cancel</button></form>`;
}
function PollCard({ attachment, conversation, ctx }) {
  const [poll, setPoll] = useState(null), [error, setError] = useState('');
  const reload = () => ctx.api.getPoll(conversation.conversationId, attachment.poll_id || attachment.id).then(setPoll).catch((e) => setError(e.status === 401 ? 'Polls unavailable for this conversation' : e.message));
  useEffect(() => { reload(); }, [conversation.conversationId, attachment.poll_id, attachment.id]);
  const options = poll?.options || [];
  const total = options.reduce((sum, option) => sum + (option.votes || 0), 0);
  return html`<section class="poll-card"><h3>${poll?.subject || attachment.subject || 'Poll'}</h3>${poll?.status === 'past' && html`<strong>Ended</strong>`}${options.map((option) => html`<button class="poll-option" disabled=${poll?.status === 'past'} onClick=${async () => { try { await ctx.api.votePoll(conversation.conversationId, poll.id || attachment.poll_id, option.id); await reload(); } catch (e) { ctx.toast(e.message, { kind: 'error' }); } }}><span>${option.title}</span><span>${option.votes || 0} · ${total ? Math.round((option.votes || 0) * 100 / total) : 0}%</span></button>`)}${error && html`<p class="form-error">${error}</p>`}</section>`;
}
function PollPanel({ conversation, ctx }) {
  const [polls, setPolls] = useState([]), [error, setError] = useState('');
  useEffect(() => { let live = true; ctx.api.getPolls(conversation.conversationId).then((items) => live && setPolls(items || [])).catch((e) => live && setError(e.status === 401 ? 'Polls unavailable for this conversation' : e.message)); return () => { live = false; }; }, [conversation.conversationId]);
  return html`<div class="panel-content">${error && html`<p>${error}</p>`}${polls.map((poll) => html`<article><strong>${poll.subject}</strong><p>${poll.options?.length || 0} options · ${poll.status || ''}</p></article>`)}${!error && !polls.length && html`<p>No polls yet.</p>`}</div>`;
}
export default definePlugin({ id: 'polls', name: 'Polls', setup(ctx) {
  ctx.ui.composerAction({ id: 'create-poll', label: 'Poll', icon: '▤', when: (c) => c.kind === 'group', async run(composer) { await ctx.ui.dialog(({ close }) => html`<${PollDialog} close=${close} create=${async (data) => { const result = await ctx.api.createPoll(composer.conversation.conversationId, data); if (result?.message) await ctx.services.refreshConversation(composer.conversation.key); }} />`); } });
  ctx.ui.attachmentRenderer('poll', ({ attachment, conversation }) => html`<${PollCard} attachment=${attachment} conversation=${conversation} ctx=${ctx} />`);
  ctx.ui.conversationPanel({ id: 'polls', title: 'Polls', icon: '▤', when: (c) => c.kind === 'group', Component: ({ conversation }) => html`<${PollPanel} conversation=${conversation} ctx=${ctx} />` });
} });
