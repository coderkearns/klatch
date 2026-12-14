import { definePlugin } from '../../app/plugins.js';
import { html } from '../../app/ui/h.js';
import { CONFIG } from '../../config.js';
import { settings, scheduledPending } from '../../app/state.js';

function General({ ctx }) {
  const update = (key, value) => {     settings.value = { ...settings.value, [key]: value }; ctx.platform.storage.set('klatch.settings.v1', settings.value);
    if (key === 'showOnline') ctx.services.syncPresence(); };
  const Toggle = ({ label, keyName }) => html`<label class="setting-row"><span>${label}</span><input type="checkbox" checked=${settings.value[keyName]} onChange=${(e) => update(keyName, e.currentTarget.checked)} /></label>`;
  return html`<section class="settings-content">
    <h2>General</h2>
    <label class="setting-row"><span>Text size</span><select value=${settings.value.textScale} onChange=${(e) => { update('textScale', Number(e.currentTarget.value)); document.documentElement.style.setProperty('--k-text-scale', e.currentTarget.value); }}>${[0.9, 1, 1.15, 1.3].map((value) => html`<option value=${value}>${Math.round(value * 100)}%</option>`)}</select></label>
    <${Toggle} label="Send on Enter" keyName="sendOnEnter" />
    <${Toggle} label="24-hour clock" keyName="clock24" />
    <${Toggle} label="Notifications" keyName="notifications" />
    ${ctx.platform.kind === 'web' && globalThis.Notification && html`<button class="button secondary" onClick=${async () => { const permission = await Notification.requestPermission(); update('notifications', permission === 'granted'); }}>Enable notifications</button>`}
    <${Toggle} label="Send read receipts" keyName="sendReadReceipts" />
    <${Toggle} label="Show as online" keyName="showOnline" />
    <${Toggle} label="Link previews" keyName="linkPreviews" />
    <button class="button danger" onClick=${async () => { const pending = scheduledPending.value; if (pending && !confirm(`${pending} scheduled messages won't send while signed out`)) return; await ctx.services.signOut(); }}>Sign out</button>
    <div class="about"><strong>Klatch v${CONFIG.version}</strong><p>A quieter, more personal way to keep up with your groups.</p><a href="https://github.com/coderkearns/klatch" target="_blank" rel="noreferrer">GitHub</a> · <a href="https://dev.groupme.com/docs/v3" target="_blank" rel="noreferrer">Protocol sources</a></div>
  </section>`;
}

export default definePlugin({
  id: 'core', name: 'General', description: 'Core app settings',
  setup(ctx) { ctx.ui.settingsPanel({ id: 'general', title: 'General', order: 0, Component: () => html`<${General} ctx=${ctx} />` }); },
});
