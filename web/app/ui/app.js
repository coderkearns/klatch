import { html, signal, useEffect, useState, useRef } from './h.js';
import * as state from '../state.js';
import { registries, dialogRequest } from '../plugins.js';
import { services } from '../services.js';
import { segmentText, isSafeUrl } from '../../lib/text.js';
import { CONFIG } from '../../config.js';
import { Icon } from './icon.js';

function relativeTime(value) {
  if (!value) return '';
  const elapsed = Date.now() - Date.parse(value);
  if (!Number.isFinite(elapsed) || elapsed < 0) return '';
  if (elapsed < 60_000) return 'now';
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)}m`;
  if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)}h`;
  if (elapsed < 604_800_000) return `${Math.floor(elapsed / 86_400_000)}d`;
  return new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' });
}
const Avatar = ({ src, name, small = false, userId, conversation }) => {
  const opener = userId != null ? registries.avatarAction.value[0] : null;
  const content = html`<span class=${`avatar ${small ? 'small' : ''}`}>${src ? html`<img src=${src} alt="" />` : (name || '?').slice(0, 1).toUpperCase()}</span>`;
  return opener
    ? html`<button type="button" class="avatar-open" aria-label=${`View profile: ${name || 'user'}`} onClick=${(event) => { event.stopPropagation(); opener.open({ userId: String(userId), name, avatarUrl: src, conversation }); }}>${content}</button>`
    : content;
};

export function Login({ platform, onToken, onDemo }) {
  const [expanded, setExpanded] = useState(false), [token, setToken] = useState(''), [error, setError] = useState('');
  const submit = async (event) => { event.preventDefault(); if (!token.trim()) return; setError(''); try { await onToken(token.trim()); } catch (err) { setError(err.message); } };
  return html`<main class="login-screen"><section class="login-panel">
    <div class="brand-mark">k</div><p class="eyebrow">A better place to catch up</p><h1>Conversations,<br/><span>together.</span></h1>
    <p class="login-copy">Your GroupMe, with a little more room to feel like yours.</p>
    <button class="button primary login-oauth" onClick=${() => platform.startOAuth()}>Sign in with GroupMe <span aria-hidden="true">↗</span></button>
    <button class="text-button" onClick=${() => setExpanded(!expanded)}>${expanded ? 'Use access token instead' : 'Have an access token?'}</button>
    ${expanded && html`<form onSubmit=${submit} class="token-form"><label for="access-token">Access token</label><input id="access-token" type="password" autocomplete="off" value=${token} onInput=${(e) => setToken(e.currentTarget.value)} placeholder="Paste your token" required /><button class="button secondary">Continue</button><a href=${CONFIG.tokenHelpUrl} target="_blank" rel="noreferrer">Log in at dev.groupme.com — your access token is shown at the top of the page</a>${error && html`<p class="form-error">${error}</p>`}</form>`}
    <div class="login-divider"><span>or explore first</span></div><button class="button demo-button" onClick=${onDemo}>Try the demo <span aria-hidden="true">→</span></button>
    <p class="privacy-note">Your account connects directly to GroupMe. Klatch never sees or stores your password.</p>
  </section><div class="login-art" aria-hidden="true"><div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div><div class="art-bubble bubble-a">the little things ✦</div><div class="art-bubble bubble-b">Alex: made it home?</div><div class="art-bubble bubble-c">always. ♡</div><div class="art-caption">Good conversations<br/>find their way back.</div></div></main>`;
}

export function TokenHandoff({ token, onContinue }) {
  const [copied, setCopied] = useState(false);
  return html`<div class="handoff-backdrop"><section class="handoff-sheet"><div class="sheet-handle"></div><p class="eyebrow">One last step</p><h1>Signed in.</h1><p>To use Klatch from your Home Screen, copy this token and paste it there.</p><code class="token-preview">${token}</code><button class="button primary" onClick=${async () => { await navigator.clipboard.writeText(token); setCopied(true); }}> ${copied ? 'Copied' : 'Copy token'}</button><button class="text-button" onClick=${onContinue}>Continue here</button></section></div>`;
}

function ConversationRow({ conversation, onOpen }) {
  return html`<button class=${`conversation-row ${conversation.unread ? 'unread' : ''} ${state.activeKey.value === conversation.key ? 'active' : ''}`} onClick=${onOpen}>
    <${Avatar} src=${conversation.imageUrl} name=${conversation.name} userId=${conversation.kind === 'dm' ? conversation.id : null} conversation=${conversation} />
    <span class="row-copy"><span class="row-title">${conversation.name || 'Unknown conversation'}${conversation.muted ? html`<span class="muted-mark">◌</span>` : ''}</span><span class="row-preview">${conversation.lastMessage?.senderName ? `${conversation.lastMessage.senderName}: ` : ''}${conversation.lastMessage?.text || (conversation.lastMessage?.hasAttachments ? 'sent an attachment' : 'No messages yet')}</span></span>
    <span class="row-meta">${relativeTime(conversation.lastMessage?.createdAt)}${conversation.unread && html`<i class="unread-dot"></i>`}</span>
  </button>`;
}

function Sidebar({ onSettings, onOpen }) {
  const [query, setQuery] = useState('');
  const conversations = state.conversationList.value.filter((item) => item.name?.toLowerCase().includes(query.toLowerCase()));
  useEffect(() => { const keydown = (event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.querySelector('.sidebar-search')?.focus(); } }; window.addEventListener('keydown', keydown); return () => window.removeEventListener('keydown', keydown); }, []);
  return html`<aside class="sidebar"><header class="sidebar-head"><div class="identity"><${Avatar} src=${state.session.value?.me?.image_url} name=${state.session.value?.me?.name} small=${true}/><span><strong>${state.session.value?.me?.name || 'Klatch'}</strong><small>${state.connection.value}</small></span></div><button class="icon-button" aria-label="Settings" title="Settings" onClick=${onSettings}><${Icon} name=\"settings\" /></button></header>
    <div class="sidebar-title"><span>Your conversations</span><span>${conversations.length}</span></div><label class="search-wrap"><${Icon} name="search" /><input class="sidebar-search" type="search" placeholder="Find a conversation" value=${query} onInput=${(e) => setQuery(e.currentTarget.value)} /></label>
    ${registries.sidebarSection.value.map(({ id, Component }) => html`<${Component} key=${id} />`)}
    <nav class="conversation-list">${conversations.map((conversation) => html`<${ConversationRow} key=${conversation.key} conversation=${conversation} onOpen=${() => onOpen(conversation.key)} />`)}${!conversations.length && html`<p class="empty-note">No conversations found.</p>`}</nav><footer class="sidebar-foot">Klatch <span>·</span> ${CONFIG.version}</footer></aside>`;
}

function Message({ message, conversation, previous }) {
  const [actionsOpen, setActionsOpen] = useState(false), [moreActions, setMoreActions] = useState(false);
  const pressTimer = useRef(null);
  const mine = String(message.senderId) === String(state.session.value?.me?.id);
  const grouped = previous && previous.senderId === message.senderId && Date.parse(message.createdAt) - Date.parse(previous.createdAt) < 5 * 60 * 1000;
  const parts = message.text ? segmentText(message) : [];
  const actions = registries.messageAction.value.filter((action) => !action.when || action.when(message, conversation, state.session.value?.me));
  const startLongPress = () => { pressTimer.current = setTimeout(() => { setActionsOpen(true); }, 500); };
  const cancelLongPress = () => { clearTimeout(pressTimer.current); pressTimer.current = null; };
  const runAction = (action) => { setActionsOpen(false); setMoreActions(false); return action.run(message, conversation); };
  const firstSafeLink = parts.findIndex((part) => part.type === 'link' && isSafeUrl(part.href));
  const renderPart = (part, index) => {
    if (part.type === 'link' && isSafeUrl(part.href)) {
      const previews = index === firstSafeLink ? registries.linkPreviewRenderer.value : [];
      return html`<span class="message-link-wrap"><a href=${part.href} target="_blank" rel="noreferrer">${part.text}</a>${previews.map(({ id, Component }) => html`<${Component} key=${id} segment=${part} message=${message} conversation=${conversation} />`)}</span>`;
    }
    if (part.type === 'mention') return html`<span class="k-mention">${part.text}</span>`;
    if (part.type === 'emoji') {
      const renderer = registries.inlineRenderer.value.find((item) => item.type === 'emoji');
      return renderer ? html`<${renderer.Component} segment=${part} message=${message} />` : part.placeholder;
    }
    return part.text;
  };
  return html`<article data-message-id=${String(message.id)} class=${`message-line ${mine ? 'mine' : ''} ${message.system ? 'system-message' : ''} ${actionsOpen ? 'action-open' : ''}`} onTouchStart=${startLongPress} onTouchEnd=${cancelLongPress} onTouchMove=${cancelLongPress}>\n    ${!mine && !message.system && !grouped && html`<${Avatar} src=${message.avatarUrl} name=${message.name} small=${true} userId=${message.senderId} conversation=${conversation}/>`}
    <div class="message-body">${!grouped && !message.system && html`<div class="message-author">${mine ? 'You' : message.name}</div>`}
      ${message.deletedAt ? html`<p class="tombstone">This message was deleted</p>` : html`${message.text && html`<div class="message-bubble">${parts.map(renderPart)}</div>`}${(message.attachments || []).filter((attachment) => !['mentions', 'emoji'].includes(attachment.type) && !(message.system && attachment.type === 'system')).map((attachment) => { const renderer = registries.attachmentRenderer.value.find((item) => item.type === attachment.type); return renderer ? html`<${renderer.Component} attachment=${attachment} message=${message} conversation=${conversation} />` : html`<span class="unsupported-chip">Unsupported attachment: ${attachment.type}</span>`; })}`}
      ${message.reactions?.length > 0 && html`<div class="reaction-row">${message.reactions.map((reaction, index) => { const renderer = registries.reactionRenderer.value[0]; return renderer ? html`<${renderer.Component} key=${`${message.id}:${index}`} reaction=${reaction} message=${message} conversation=${conversation} />` : html`<span class="reaction-chip">${reaction.code || '♥'} ${reaction.userIds?.length || 0}</span>`; })}</div>`}
      ${message.createdAt && html`<time class="message-time" dateTime=${message.createdAt}>${new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !state.settings.value.clock24 })}</time>`}${message.updatedAt && html`<small class="edited-label">edited</small>`}${message.failed && html`<button class="retry-message" onClick=${() => services.sendDraft(conversation.key, { text: message.text, attachments: message.attachments }).catch(() => {})}>Not sent · Retry</button>`}
      ${actions.length > 0 && html`<div class=\"message-toolbar\">${actions.slice(0, 3).map((action) => html`<button title=${action.label} onClick=${() => runAction(action)}>${action.icon || action.label}</button>`)}${actions.length > 3 && html`<div class=\"action-menu-wrap\"><button aria-label=\"More message actions\" onClick=${() => setMoreActions(!moreActions)}>···</button>${moreActions && html`<div class=\"floating-menu\">${actions.slice(3).map((action) => html`<button onClick=${() => runAction(action)}>${action.icon || ''} ${action.label}</button>`)}</div>`}</div>`}${actionsOpen && html`<div class=\"action-sheet\">${actions.map((action) => html`<button onClick=${() => runAction(action)}>${action.icon || ''} ${action.label}</button>`)}</div>`}</div>`}
    </div>
  </article>`;
}

function MessageList({ conversation }) {
  const thread = state.threads.value.get(conversation.key);
  const sentinel = useRef(null), list = useRef(null), stickToBottom = useRef(true);
  useEffect(() => {
    if (!sentinel.current || !globalThis.IntersectionObserver) return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) services.loadOlder(conversation.key); }, { root: list.current, rootMargin: '160px 0px 0px' });
    observer.observe(sentinel.current); return () => observer.disconnect();
  }, [conversation.key]);
  useEffect(() => { if (list.current && stickToBottom.current) list.current.scrollTop = list.current.scrollHeight; }, [thread?.items?.length]);
  const items = thread?.items || [];
  return html`<div class="message-list" ref=${list} onScroll=${(event) => { const node = event.currentTarget; stickToBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 70; }}><div ref=${sentinel}></div>${thread?.loadingOlder && html`<div class="loading-note">Loading older messages…</div>`}${items.map((message, i) => { const previous = items[i - 1]; const day = message.createdAt ? new Date(message.createdAt).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : ''; const previousDay = previous?.createdAt ? new Date(previous.createdAt).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : ''; return html`${day && day !== previousDay && html`<div class=\"day-separator\"><span>${day}</span></div>`}<${Message} key=${message.id} message=${message} conversation=${conversation} previous=${previous} />${conversation.kind === 'dm' && thread?.seen === message.id && html`<small class=\"seen-label\">Seen</small>`}`; })}${!items.length && !thread?.loadingOlder && html`<div class="thread-empty"><span>✳</span><p>It’s a fresh start.</p></div>`}</div>`;
}

function Composer({ conversation }) {
  const textRef = useRef(null), [text, setTextState] = useState(''), [attachments, setAttachments] = useState([]), [sending, setSending] = useState(false), [menu, setMenu] = useState(false), [actionsMenu, setActionsMenu] = useState(false), [uploadCount, setUploadCount] = useState(0);
  const sendHandler = useRef(null);
  const draft = useRef(signal({ text: '', attachments: [], meta: {} }));
  const updateDraft = (nextText = text, nextAttachments = attachments, nextMeta = draft.current.value.meta) => { draft.current.value = { text: nextText, attachments: nextAttachments, meta: nextMeta }; };
  const setText = (value) => { setTextState(value); updateDraft(value); };
  const composer = {
    conversation, draft: draft.current, setText,
    insertText(value) { const el = textRef.current; const start = el?.selectionStart ?? text.length, end = el?.selectionEnd ?? text.length; setText(`${text.slice(0, start)}${value}${text.slice(end)}`); requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + value.length, start + value.length); }); },
    addAttachment(attachment) { const next = [...attachments, attachment]; setAttachments(next); updateDraft(text, next); },
    removeAttachment(index) { const next = attachments.filter((_, i) => i !== index); setAttachments(next); updateDraft(text, next); },
    setMeta(pluginId, value) { updateDraft(text, attachments, { ...draft.current.value.meta, [pluginId]: value }); },
    trackUpload(promise) { setUploadCount((count) => count + 1); return Promise.resolve(promise).finally(() => setUploadCount((count) => Math.max(0, count - 1))); },
    get pendingUploads() { return uploadCount; },
    setSendHandler(handler) { sendHandler.current = typeof handler === 'function' ? handler : null; },
    send: null, clear() { setText(''); setAttachments([]); updateDraft('', [], {}); }, focus() { textRef.current?.focus(); },
  };
  const send = async () => {
    if ((!text.trim() && !attachments.length) || sending || uploadCount) return;
    setSending(true);
    try {
      const value = { ...draft.current.value, text: text.trim(), attachments: [...attachments] };
      if (sendHandler.current) await sendHandler.current(composer, value);
      else await services.sendDraft(conversation.key, value);
      setText(''); setAttachments([]); updateDraft('', [], {});
    } catch {} finally { setSending(false); textRef.current?.focus(); }
  };
  composer.send = send;
  const actions = registries.composerAction.value.filter((action) => !action.when || action.when(conversation));
  const sendOptions = registries.composerSendOption.value.filter((action) => !action.when || action.when(conversation));
  const accessories = registries.composerAccessory.value;
  return html`<section class="composer-wrap">${accessories.map(({ id, Component }) => html`<${Component} key=${id} composer=${composer} />`)}
    <div class="composer-tools">${actions.map((action) => html`<button key=${action.id} class="composer-tool" title=${action.label} onClick=${() => action.run(composer)}>${action.icon || '+'}<span>${action.label}</span></button>`)}
      ${actions.length > 0 && html`<div class="composer-action-menu"><button type="button" class="composer-tool composer-action-trigger" aria-label="More composer actions" aria-expanded=${actionsMenu} onClick=${() => setActionsMenu(!actionsMenu)}>＋</button>${actionsMenu && html`<div class="floating-menu composer-action-dropdown">${actions.map((action) => html`<button key=${action.id} onClick=${() => { setActionsMenu(false); action.run(composer); }}>${action.icon || '+'} ${action.label}</button>`)}</div>`}</div>`}
    </div>
    ${attachments.length > 0 && html`<div class="attachment-chips">${attachments.map((attachment, index) => html`<span class="attachment-chip">${attachment.name || attachment.type}<button aria-label="Remove attachment" onClick=${() => composer.removeAttachment(index)}>×</button></span>`)}</div>`}
    <div class="composer-box"><textarea ref=${textRef} rows="1" maxlength="1000" placeholder=${`Message ${conversation.name || 'conversation'}…`} value=${text} onInput=${(e) => { setText(e.currentTarget.value); services.sendTyping(conversation.key); e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 144)}px`; }} onKeyDown=${(e) => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(max-width: 767px)').matches && state.settings.value.sendOnEnter && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
      ${text.length > 900 && html`<span class="char-count">${text.length}/1000</span>`}<div class="send-controls">${sendOptions.length > 0 && html`<div class="send-option-wrap"><button class="icon-button" aria-label="More send options" onClick=${() => setMenu(!menu)}>⌄</button>${menu && html`<div class="floating-menu">${sendOptions.map((option) => html`<button onClick=${() => { setMenu(false); option.run(composer); }}>${option.icon || ''} ${option.label}</button>`)}</div>`}</div>`}<button class="send-button" disabled=${(!text.trim() && !attachments.length) || sending || uploadCount > 0} onClick=${send} aria-label="Send message">${sending ? '…' : html`<${Icon} name="send" size=${17} />`}</button></div>
    </div><div class="composer-hint">Enter to send <span>·</span> Shift + Enter for a new line</div></section>`;
}

function ConversationView({ onBack }) {
  const key = state.activeKey.value;
  const conversation = state.groups.value.get(key) || state.chats.value.get(key);
  const [panel, setPanel] = useState(null);
  if (!conversation) return html`<section class="conversation-empty"><span class="brand-mark">k</span><h2>Make yourself at home.</h2><p>Choose a conversation to pick up where you left off.</p></section>`;
  const panels = registries.conversationPanel.value.filter((item) => !item.when || item.when(conversation));
  const typingMap = state.typing.value.get(conversation.conversationId);
  const isTyping = typingMap && [...typingMap.values()].some((expiresAt) => expiresAt > Date.now());
  return html`<section class=${`conversation-view ${panel ? 'has-panel' : ''}`}><header class="conversation-head"><button class="icon-button back-button" onClick=${onBack} aria-label="Back"><${Icon} name="back" /></button><${Avatar} src=${conversation.imageUrl} name=${conversation.name} small=${true} userId=${conversation.kind === 'dm' ? conversation.id : null} conversation=${conversation}/><div class="conversation-heading"><h1>${conversation.name}</h1><p>${isTyping ? 'Someone is typing…' : conversation.kind === 'group' ? `${conversation.membersCount || 0} members` : 'Direct message'}</p></div><div class="head-actions">${panels.map((item) => html`<button class=${`icon-button ${panel === item.id ? 'selected' : ''}`} title=${item.title} onClick=${() => setPanel(panel === item.id ? null : item.id)}>${item.icon || '◫'}</button>`)}</div></header>
    ${registries.conversationBanner.value.map(({ id, Component }) => html`<${Component} key=${id} conversation=${conversation} />`)}
    <${MessageList} conversation=${conversation}/><${Composer} conversation=${conversation}/>
    ${panel && (() => { const selected = panels.find((item) => item.id === panel); return selected && html`<aside class="conversation-panel"><header><h2>${selected.title}</h2><button class="icon-button" onClick=${() => setPanel(null)} aria-label="Close panel">×</button></header><${selected.Component} conversation=${conversation} close=${() => setPanel(null)} /></aside>`; })()}
  </section>`;
}

function SettingsModal({ onClose }) {
  const panels = registries.settingsPanel.value;
  const [selected, setSelected] = useState(panels[0]?.id);
  const item = panels.find((panel) => panel.id === selected);
  return html`<div class="modal-backdrop" onClick=${(e) => { if (e.target === e.currentTarget) onClose(); }}><section class="settings-modal" role="dialog" aria-modal="true" aria-label="Settings"><header><div><p class="eyebrow">Klatch preferences</p><h1>Settings</h1></div><button class="icon-button" onClick=${onClose} aria-label="Close settings"><${Icon} name="close" /></button></header><nav class="settings-nav">${panels.map((panel) => html`<button class=${selected === panel.id ? 'active' : ''} onClick=${() => setSelected(panel.id)}>${panel.title}</button>`)}</nav><main>${item && html`<${item.Component} />`}</main></section></div>`;
}

function DialogHost() {
  const request = dialogRequest.value;
  if (!request) return null;
  const close = (result) => { dialogRequest.value = null; request.resolve(result); };
  return html`<div class="modal-backdrop" onClick=${(e) => { if (e.target === e.currentTarget) close(null); }}><section class="dialog-shell" role="dialog" aria-modal="true"><button class="icon-button dialog-close" aria-label="Close" onClick=${() => close(null)}>×</button><${request.Component} ...${request.props} close=${close} /></section></div>`;
}

function Toasts() {
  return html`<div class="toast-stack" aria-live="polite">${state.toasts.value.map((toast) => html`<div class=${`toast ${toast.kind || ''}`}>${toast.text}</div>`)}</div>`;
}

export function App({ platform, tokenHandoff, clearHandoff }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => { const openSettings = () => setSettingsOpen(true); window.addEventListener('klatch:settings', openSettings); return () => window.removeEventListener('klatch:settings', openSettings); }, []);
  const open = (key) => { services.openConversation(key).catch((error) => services.toast?.(error.message, { kind: 'error' })); };
  return html`${tokenHandoff && html`<${TokenHandoff} token=${tokenHandoff} onContinue=${clearHandoff} />`}
    <div class="app-frame"><${Sidebar} onSettings=${() => setSettingsOpen(true)} onOpen=${open}/><${ConversationView} onBack=${() => { state.activeKey.value = null; }} /></div>
    ${settingsOpen && html`<${SettingsModal} onClose=${() => setSettingsOpen(false)} />`}<${DialogHost}/><${Toasts}/>`;
}
