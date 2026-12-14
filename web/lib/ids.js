export function compareIds(a, b) {
  const left = BigInt(a);
  const right = BigInt(b);
  return left < right ? -1 : left > right ? 1 : 0;
}

export function maxId(ids) {
  let max = null;
  for (const id of ids ?? []) if (id != null && (max == null || compareIds(id, max) > 0)) max = String(id);
  return max;
}

function ordered(a, b) { return compareIds(a, b) <= 0 ? [String(a), String(b)] : [String(b), String(a)]; }
export function dmConversationId(a, b) { return ordered(a, b).join('+'); }
export function dmChannel(a, b) { return `/direct_message/${ordered(a, b).join('_')}`; }
export function conversationKey(kind, id) { return `${kind === 'group' ? 'group' : 'dm'}:${id}`; }
export function parseConversationKey(key) {
  const match = /^(group|dm):(.+)$/.exec(String(key));
  if (!match) throw new TypeError(`Invalid conversation key: ${key}`);
  return { kind: match[1], id: match[2] };
}
export function guid() { return globalThis.crypto.randomUUID(); }
