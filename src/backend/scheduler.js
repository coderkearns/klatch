import { applyResult, dueAction, recoverOnLoad, reschedule, STORAGE_KEY } from '../../web/lib/schedule.js';
import { executePrebuilt } from '../../web/lib/http.js';

export function createScheduler() {
  let jobs = [];
  let app = null;
  let timer = null;
  let running = false;

  const persist = async () => {
    if (!app) return;
    await app.store.set(STORAGE_KEY, jobs);
    app.push('schedule:changed', jobs);
  };
  const token = async () => {
    try {
      const secret = await app.secrets.get('groupme_token');
      return secret || await app.store.get('groupme_token');
    } catch { return await app.store.get('groupme_token'); }
  };
  const notifyTransition = (before, after) => {
    if (before.status === after.status) return;
    const title = after.status === 'sent' ? 'Scheduled message sent' : after.status === 'failed' ? 'Scheduled message failed' : after.status === 'missed' ? 'Scheduled message missed' : null;
    if (!title) return;
    const body = after.status === 'sent'
      ? `${after.conversation.name}: ${(after.message.text || 'sent an attachment').slice(0, 60)}`
      : after.status === 'failed' ? after.lastError : `Klatch wasn't running at ${new Date(after.sendAt).toLocaleString()}`;
    app.notify(title, body, { id: `sched:${after.id}` });
  };
  const tick = async () => {
    if (running || !app) return;
    running = true;
    try {
      for (let i = 0; i < jobs.length; i++) {
        const old = jobs[i];
        const action = dueAction(old, Date.now());
        if (action === 'miss') {
          jobs[i] = { ...old, status: 'missed' };
          await persist();
          notifyTransition(old, jobs[i]);
        } else if (action === 'send') {
          jobs[i] = { ...old, status: 'sending' };
          await persist();
          const accessToken = await token();
          const result = accessToken
            ? await executePrebuilt(jobs[i].request, { token: accessToken, fetch })
            : { ok: false, status: 401, error: 'Signed out' };
          jobs[i] = accessToken ? applyResult(jobs[i], result) : { ...jobs[i], status: 'failed', lastError: 'Signed out' };
          await persist();
          notifyTransition(old, jobs[i]);
        }
      }
    } finally { running = false; }
  };
  const findJob = (id) => jobs.findIndex((job) => job.id === id);
  const api = {
    'schedule.list': async () => jobs,
    'schedule.put': async ({ job }) => {
      const index = findJob(job.id);
      if (index === -1) jobs = [...jobs, job];
      else jobs = jobs.map((current, i) => i === index ? job : current);
      await persist();
      return jobs;
    },
    'schedule.remove': async ({ id }) => {
      jobs = jobs.filter((job) => job.id !== id);
      await persist();
      return jobs;
    },
    'schedule.sendNow': async ({ id }) => {
      jobs = jobs.map((job) => job.id === id ? reschedule(job, Date.now()) : job);
      await persist();
      await tick();
      return jobs;
    },
  };
  return {
    api,
    async start(activeApp) {
      app = activeApp;
      jobs = recoverOnLoad(await app.store.get(STORAGE_KEY) || []);
      await persist();
      await tick();
      timer = setInterval(() => { tick().catch((error) => console.error(error)); }, 5000);
    },
    pendingCount() { return jobs.filter((job) => job.status === 'pending' || job.status === 'sending').length; },
  };
}
