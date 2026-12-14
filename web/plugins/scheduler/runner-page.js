import { STORAGE_KEY, applyResult, dueAction, recoverOnLoad } from '../../lib/schedule.js';
import { executePrebuilt } from '../../lib/http.js';

const DEMO_KEY = 'klatch.demo.schedule.v1';

export function createPageRunner(ctx, onJobs) {
  let jobs = [];
  let active = true;
  let ready = Promise.resolve();
  const demo = Boolean(ctx.state.session.value?.demo);
  const read = async () => {
    if (demo) {
      try { return JSON.parse(sessionStorage.getItem(DEMO_KEY) || '[]'); } catch { return []; }
    }
    return await ctx.platform.storage.get(`klatch.${STORAGE_KEY}`) || [];
  };
  const persist = async () => {
    onJobs(jobs);
    if (demo) sessionStorage.setItem(DEMO_KEY, JSON.stringify(jobs));
    else await ctx.platform.storage.set(`klatch.${STORAGE_KEY}`, jobs);
  };
  const tickLocked = async () => {
    if (!active) return;
    const run = async () => {
      jobs = recoverOnLoad(await read());
      for (let i = 0; i < jobs.length; i++) {
        const action = dueAction(jobs[i], Date.now());
        if (action === 'miss') {
          jobs[i] = { ...jobs[i], status: 'missed' };
          await persist();
        } else if (action === 'send') {
          const sending = { ...jobs[i], status: 'sending' };
          jobs[i] = sending;
          await persist();
          const transport = ctx.services.transport();
          const result = await executePrebuilt(sending.request, { token: transport.token, fetch: transport.fetch });
          jobs[i] = applyResult(sending, result);
          await persist();
          if (jobs[i].status === 'sent') await ctx.services.refreshConversation(jobs[i].conversation.key);
        }
      }
    };
    if (navigator.locks?.request) await navigator.locks.request('klatch-scheduler', { ifAvailable: true }, async (lock) => { if (lock) await run(); });
    else await run();
  };
  const tick = () => tickLocked().catch((error) => ctx.toast(error.message, { kind: 'error' }));
  let timer;
  let visible;
  const start = () => {
    ready = (async () => { jobs = recoverOnLoad(await read()); await persist(); tick(); })();
    ready.catch((error) => ctx.toast(error.message, { kind: 'error' }));
    timer = setInterval(tick, 5000);
    visible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', visible);
    return ready;
  };
  const put = async (job) => { await ready; const index = jobs.findIndex((item) => item.id === job.id); if (index < 0) jobs = [...jobs, job]; else jobs = jobs.map((item) => item.id === job.id ? job : item); await persist(); };
  const remove = async (id) => { await ready; jobs = jobs.filter((job) => job.id !== id); await persist(); };
  const stop = () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  return { start, stop, put, remove, list: () => jobs };
}
