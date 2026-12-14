export function isSafeUrl(value) {
  try { return ['http:', 'https:', 'mailto:'].includes(new URL(value).protocol); } catch { return false; }
}

export function segmentText(message) {
  const text = String(message?.text ?? '');
  const attachments = message?.attachments ?? [];
  const mentions = attachments.find(a => a?.type === 'mentions');
  const loci = (mentions?.loci ?? []).map((locus, i) => ({ start: Number(locus[0]), end: Number(locus[0]) + Number(locus[1]), userId: mentions.user_ids?.[i] })).filter(x => Number.isInteger(x.start) && Number.isInteger(x.end) && x.start >= 0 && x.end <= text.length).sort((a,b) => a.start-b.start);
  const emoji = attachments.find(a => a?.type === 'emoji');
  const placeholder = emoji?.placeholder;
  const tokens = [];
  for (const m of loci) tokens.push({ start:m.start,end:m.end,type:'mention', userId:m.userId });
  if (placeholder) {
    let from=0, index=0, at;
    while ((at=text.indexOf(placeholder, from)) !== -1) { tokens.push({start:at,end:at+placeholder.length,type:'emoji',packId:emoji.charmap?.[index]?.[0],index:emoji.charmap?.[index]?.[1],placeholder}); from=at+placeholder.length; index++; }
  }
  // URLs are tokenized only outside mentions/emoji; punctuation remains ordinary text.
  const occupied = tokens.map(t=>[t.start,t.end]);
  for (const match of text.matchAll(/https?:\/\/\S+/g)) {
    let raw=match[0], end=match.index+raw.length;
    while (/[.,!?)]$/.test(raw)) { raw=raw.slice(0,-1); end--; }
    if (raw && !occupied.some(([a,b])=>match.index < b && end > a)) tokens.push({start:match.index,end,type:'link',href:raw});
  }
  tokens.sort((a,b)=>a.start-b.start || a.end-b.end);
  const out=[]; let cursor=0;
  for (const t of tokens) {
    if (t.start < cursor) continue;
    if (t.start>cursor) out.push({type:'text',text:text.slice(cursor,t.start)});
    const part=text.slice(t.start,t.end);
    out.push(t.type==='link' ? {type:'link',text:part,href:t.href} : t.type==='mention' ? {type:'mention',text:part,userId:t.userId} : {type:'emoji',packId:t.packId,index:t.index,placeholder:part});
    cursor=t.end;
  }
  if (cursor<text.length || !out.length) out.push({type:'text',text:text.slice(cursor)});
  return out;
}

export function computeLoci(text, mentions = []) {
  const user_ids=[], loci=[]; let searchFrom=0;
  for (const mention of mentions) {
    const name=String(mention.name ?? '');
    if (!name) continue;
    const needle=`@${name}`, start=String(text).indexOf(needle,searchFrom);
    if (start<0) continue;
    user_ids.push(String(mention.userId)); loci.push([start,needle.length]); searchFrom=start+needle.length;
  }
  return loci.length ? {type:'mentions',user_ids,loci} : null;
}
