export const MISSED_AFTER_MS = 600000;
export const RETRY_DELAYS_MS = [30000, 120000, 600000];
export const STORAGE_KEY = 'schedule.v1';

export function createJob({ conversation, message, request, sendAt, now = Date.now() }) {
  return {
    id: globalThis.crypto.randomUUID(), createdAt: now, sendAt: Number(sendAt), status: 'pending',
    attempts: 0, nextAttemptAt: null, lastError: null, sentAt: null, sentMessageId: null,
    conversation: { key: conversation.key, name: conversation.name },
    message: { text: message.text, attachments: message.attachments || [] }, request,
  };
}

export function dueAction(job, now) {
  if (job.status !== 'pending' || now < job.sendAt || (job.nextAttemptAt != null && now < job.nextAttemptAt)) return 'wait';
  if (job.attempts === 0 && now - job.sendAt > MISSED_AFTER_MS) return 'miss';
  return 'send';
}

export function applyResult(job, result, now = Date.now()) {
  if (result?.ok || result?.status === 409) return { ...job, status: 'sent', sentAt: now, sentMessageId: result?.messageId ?? null, nextAttemptAt: null, lastError: null };
  const status = Number(result?.status) || 0;
  const error = result?.error || `Request failed (${status})`;
  if (status === 429 || status >= 500 || status === 0) {
    const attempts = job.attempts + 1;
    if (attempts <= RETRY_DELAYS_MS.length) return { ...job, status: 'pending', attempts, nextAttemptAt: now + RETRY_DELAYS_MS[attempts - 1], lastError: error };
    return { ...job, status: 'failed', attempts, nextAttemptAt: null, lastError: error };
  }
  return { ...job, status: 'failed', nextAttemptAt: null, lastError: error };
}

export function reschedule(job, sendAt) {
  return { ...job, status: 'pending', sendAt: Number(sendAt), attempts: 0, nextAttemptAt: null, lastError: null, sentAt: null, sentMessageId: null };
}

export function recoverOnLoad(jobs) {
  return (jobs || []).map((job) => job.status === 'sending' ? { ...job, status: 'pending', nextAttemptAt: null } : job);
}

export function nextWakeAt(jobs) {
  let next = null;
  for (const job of jobs || []) {
    if (job.status !== 'pending') continue;
    const at = Math.max(job.sendAt, job.nextAttemptAt ?? 0);
    if (next === null || at < next) next = at;
  }
  return next;
}
