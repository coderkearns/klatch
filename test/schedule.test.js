import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSED_AFTER_MS, RETRY_DELAYS_MS, applyResult, createJob, dueAction, nextWakeAt, recoverOnLoad, reschedule } from '../web/lib/schedule.js';

const job = (patch = {}) => ({ id: 'j', createdAt: 0, sendAt: 1000, status: 'pending', attempts: 0, nextAttemptAt: null, lastError: null, sentAt: null, sentMessageId: null, conversation: { key: 'group:1', name: 'Group' }, message: { text: 'hello', attachments: [] }, request: { method: 'POST', url: '/', body: '{}' }, ...patch });

test('createJob retains a prebuilt request and expected message data', () => {
  const result = createJob({ conversation: { key: 'dm:2', name: 'Alex', ignored: true }, message: { text: 'hi', attachments: [] }, request: { method: 'POST', url: '/x', body: '{}' }, sendAt: 1234, now: 12 });
  assert.deepEqual({ ...result, id: 'id' }, { id: 'id', createdAt: 12, sendAt: 1234, status: 'pending', attempts: 0, nextAttemptAt: null, lastError: null, sentAt: null, sentMessageId: null, conversation: { key: 'dm:2', name: 'Alex' }, message: { text: 'hi', attachments: [] }, request: { method: 'POST', url: '/x', body: '{}' } });
  assert.ok(result.id);
});

test('miss boundary is inclusive at ten minutes and retries are never missed', () => {
  assert.equal(MISSED_AFTER_MS, 600000);
  assert.equal(dueAction(job(), 1000 + 600000), 'send');
  assert.equal(dueAction(job(), 1000 + 600001), 'miss');
  assert.equal(dueAction(job({ attempts: 1 }), 1000 + 600001), 'send');
  assert.equal(dueAction(job({ nextAttemptAt: 5000 }), 4000), 'wait');
});

test('applyResult handles success, duplicate, bad request and network retries', () => {
  assert.deepEqual(applyResult(job(), { ok: true, status: 200, messageId: '42' }, 2000), { ...job(), status: 'sent', sentAt: 2000, sentMessageId: '42' });
  assert.equal(applyResult(job(), { ok: false, status: 409 }, 2000).status, 'sent');
  assert.equal(applyResult(job(), { ok: false, status: 400, error: 'bad' }, 2000).status, 'failed');
  const network = applyResult(job(), { ok: false, status: 0, error: 'offline' }, 2000);
  assert.equal(network.status, 'pending');
  assert.equal(network.attempts, 1);
  assert.equal(network.nextAttemptAt, 2000 + RETRY_DELAYS_MS[0]);
});

test('retry ladder schedules 30s, 2m, 10m, then fails', () => {
  let current = job();
  for (const [index, delay] of RETRY_DELAYS_MS.entries()) {
    current = applyResult(current, { status: 500, error: 'server error' }, 10000 + index);
    assert.equal(current.status, 'pending');
    assert.equal(current.attempts, index + 1);
    assert.equal(current.nextAttemptAt, 10000 + index + delay);
  }
  current = applyResult(current, { status: 500, error: 'server error' }, 20000);
  assert.equal(current.status, 'failed');
  assert.equal(current.attempts, 4);
});

test('reschedule clears prior attempt state and recovery resets sending jobs', () => {
  assert.deepEqual(reschedule(job({ attempts: 2, nextAttemptAt: 9, lastError: 'x', status: 'failed' }), 20), { ...job(), sendAt: 20 });
  const recovered = recoverOnLoad([job({ status: 'sending' }), job({ status: 'sent' })]);
  assert.equal(recovered[0].status, 'pending');
  assert.equal(recovered[0].nextAttemptAt, null);
  assert.equal(recovered[1].status, 'sent');
});

test('nextWakeAt uses the earlier due or retry timestamp', () => {
  assert.equal(nextWakeAt([job({ sendAt: 100 }), job({ sendAt: 50, nextAttemptAt: 80 })]), 80);
  assert.equal(nextWakeAt([job({ status: 'sent' })]), null);
});
