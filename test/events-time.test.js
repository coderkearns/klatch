import test from 'node:test';
import assert from 'node:assert/strict';
import { toIsoWithOffset } from '../web/plugins/events/time.js';

test('local date conversion retains the local UTC offset', () => {
  process.env.TZ = 'America/New_York';
  assert.equal(toIsoWithOffset(new Date('2026-07-29T18:29:19.110Z')), '2026-07-29T14:29:19.110-04:00');
});
