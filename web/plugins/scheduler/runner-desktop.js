export function createDesktopRunner(ctx, onJobs) {
  const tiny = globalThis.tiny;
  let jobs = [];
  const refresh = async () => {
    jobs = await tiny.api.call('schedule.list', {});
    onJobs(jobs);
    return jobs;
  };
  const offChanged = tiny.api.on('schedule:changed', async (updated) => {
    const oldSent = new Set(jobs.filter((job) => job.status === 'sent').map((job) => job.id));
    jobs = updated;
    onJobs(jobs);
    for (const job of jobs) if (job.status === 'sent' && !oldSent.has(job.id)) await ctx.services.refreshConversation(job.conversation.key);
  });
  const offOpen = tiny.api.on('scheduler:open', (payload) => ctx.events.emit('scheduler:open', payload || {}));
  return {
    start: refresh,
    list: () => jobs,
    put: async (job) => { jobs = await tiny.api.call('schedule.put', { job }); onJobs(jobs); },
    remove: async (id) => { jobs = await tiny.api.call('schedule.remove', { id }); onJobs(jobs); },
    sendNow: async (id) => { jobs = await tiny.api.call('schedule.sendNow', { id }); onJobs(jobs); },
    stop() { offChanged(); offOpen(); },
  };
}
