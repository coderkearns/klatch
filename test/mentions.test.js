import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMentions } from '../web/plugins/mentions/logic.js';

test('mention loci use UTF-16 offsets after emoji and preserve mention order', () => {
  const draft = { text: '😀 @Alex and @Alex', attachments: [], meta: { mentions: [
    { userId: '2', name: 'Alex' }, { userId: '3', name: 'Alex' },
  ] } };
  const result = applyMentions(draft);
  assert.deepEqual(result.attachments, [{ type: 'mentions', user_ids: ['2', '3'], loci: [[3, 5], [13, 5]] }]);
});

test('mention transform leaves drafts unchanged if no mentioned name occurs', () => {
  const draft = { text: 'hello', attachments: [], meta: { mentions: [{ userId: '2', name: 'Alex' }] } };
  assert.equal(applyMentions(draft), draft);
});
