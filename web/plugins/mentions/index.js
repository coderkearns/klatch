import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';
import { applyMentions } from './logic.js';

function MentionAccessory({ composer, ctx }) {
  const [members, setMembers] = useState([]);
  const [query, setQuery] = useState(null);
  const text = composer.draft.value.text || '';
  useEffect(() => {
    let live = true;
    const conversation = composer.conversation;
    if (conversation.kind !== 'group') { setMembers([]); return; }
    ctx.services.getMembers(conversation.id).then((rows) => { if (live) setMembers(rows || []); }).catch(() => {});
    return () => { live = false; };
  }, [composer.conversation.key]);
  useEffect(() => {
    const match = text.match(/(?:^|\s)@([^\s@]*)$/);
    setQuery(match ? { value: match[1], start: text.length - match[1].length - 1 } : null);
  }, [text]);
  if (query == null || composer.conversation.kind !== 'group') return null;
  const matches = members.filter((member) => member.nickname && member.nickname.toLowerCase().includes(query.value.toLowerCase())).slice(0, 6);
  const me = ctx.state.session.value?.me?.id;
  const current = ctx.state.groups.value.get(composer.conversation.key);
  const mine = members.find((member) => String(member.userId) === String(me));
  const canEveryone = mine?.roles?.some((role) => ['admin', 'owner'].includes(String(role).toLowerCase()));
  const choose = (member) => {
    const value = member.userId === '-1' ? 'everyone' : member.nickname;
    const nextText = `${text.slice(0, query.start)}@${value} `;
    composer.setText(nextText);
    const existing = composer.draft.value.meta.mentions || [];
    composer.setMeta('mentions', [...existing, { userId: String(member.userId), name: value }]);
  };
  return html`<div class="mention-suggestions" role="listbox" aria-label="Mention someone">
    ${matches.map((member) => html`<button type="button" role="option" onClick=${() => choose(member)}>${member.nickname}</button>`)}
    ${canEveryone && html`<button type="button" role="option" onClick=${() => choose({ userId: '-1', nickname: 'everyone' })}>@everyone</button>`}
  </div>`;
}

export default definePlugin({
  id: 'mentions', name: 'Mentions',
  setup(ctx) {
    const off = ctx.hooks.beforeSend((draft) => applyMentions(draft));
    ctx.ui.composerAccessory({ id: 'mentions-autocomplete', order: 20, Component: (props) => html`<${MentionAccessory} ...${props} ctx=${ctx} />` });
    return off;
  },
});
