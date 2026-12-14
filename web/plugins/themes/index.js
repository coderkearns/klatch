import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';
import { PRESETS, FONT_STACKS, validateTheme, toCssVars } from '../../lib/theme.js';

const DEFAULT_CONFIG = { activeId: 'system', custom: [] };
const presetList = Object.values(PRESETS);
const tokenLabels = {
  bg: 'Background', bgElev: 'Elevated surface', bgInput: 'Input surface', border: 'Border',
  text: 'Text', textMuted: 'Muted text', accent: 'Accent', accentText: 'Accent text',
  bubbleMe: 'My message', bubbleMeText: 'My message text', bubbleOther: 'Other message',
  bubbleOtherText: 'Other message text', mention: 'Mention', link: 'Link', danger: 'Danger',
  success: 'Success', warning: 'Warning', unread: 'Unread', selection: 'Selection',
};

function configFrom(ctx) {
  const saved = ctx.state.settings.value.plugins?.themes;
  return saved && typeof saved === 'object' ? { ...DEFAULT_CONFIG, ...saved, custom: Array.isArray(saved.custom) ? saved.custom : [] } : DEFAULT_CONFIG;
}

function applyTheme(theme) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(toCssVars(theme))) root.style.setProperty(name, value);
  root.style.colorScheme = theme.base;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme.colors.bg;
  let style = document.getElementById('k-custom-css');
  if (!style) {
    style = document.createElement('style');
    style.id = 'k-custom-css';
    document.head.append(style);
  }
  style.textContent = theme.customCss;
}

function installPanelStyles() {
  if (document.getElementById('k-theme-ui-css')) return;
  const style = document.createElement('style');
  style.id = 'k-theme-ui-css';
  style.textContent = `
    .theme-intro { color: var(--k-text-muted); font-size: .8rem; line-height: 1.5; }
    .theme-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin: 16px 0; }
    .theme-card { display: grid; gap: 6px; min-width: 0; padding: 10px; border: 1px solid var(--k-border); border-radius: 13px; background: var(--k-bg); color: var(--k-text); text-align: left; cursor: pointer; }
    .theme-card.selected { border-color: var(--k-accent); box-shadow: 0 0 0 1px var(--k-accent); }
    .theme-card strong { overflow: hidden; font-size: .76rem; text-overflow: ellipsis; white-space: nowrap; }
    .theme-card small { color: var(--k-text-muted); font-size: .65rem; }
    .theme-swatches { display: flex; gap: 4px; height: 25px; padding: 3px; border-radius: 8px; background: var(--k-bg-input); }
    .theme-swatches i { flex: 1; border: 1px solid color-mix(in srgb, var(--k-border) 60%, transparent); border-radius: 5px; }
    .theme-tools { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
    .theme-tools .button { min-height: 38px; padding: 0 12px; font-size: .72rem; }
    .theme-file { position: relative; overflow: hidden; cursor: pointer; }
    .theme-file input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
    .theme-import-label { display: grid; gap: 7px; margin: 14px 0; color: var(--k-text-muted); font-size: .75rem; }
    .theme-import-label textarea { width: 100%; min-height: 76px; padding: 10px; border: 1px solid var(--k-border); border-radius: 10px; background: var(--k-bg-input); color: var(--k-text); font: .75rem ui-monospace, monospace; resize: vertical; }
    .theme-error { color: var(--k-danger); font-size: .76rem; }
    .theme-editor { margin-top: 20px; padding: 15px; border: 1px solid var(--k-border); border-radius: 16px; background: var(--k-bg); }
    .theme-editor-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .theme-editor-heading .eyebrow { margin-bottom: 4px; }
    .theme-editor-heading h3 { margin: 0; font-size: .95rem; }
    .theme-editor .setting-row { gap: 8px; font-size: .75rem; }
    .theme-editor .setting-row > input[type="text"] { width: 55%; min-width: 0; padding: 7px 9px; border: 1px solid var(--k-border); border-radius: 8px; background: var(--k-bg-input); font-size: max(16px, .8rem); }
    .theme-editor .setting-row select { max-width: 54%; }
    .theme-color-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px 10px; padding: 12px 0; }
    .theme-color-row { display: flex; align-items: center; gap: 5px; min-width: 0; color: var(--k-text-muted); font-size: .65rem; }
    .theme-color-row span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .theme-color-row input { width: 25px; height: 25px; padding: 0; border: 0; border-radius: 7px; background: transparent; }
    .theme-color-row code { color: var(--k-text); font-size: .59rem; }
    .theme-radius input { width: 45%; accent-color: var(--k-accent); }
    .theme-radius output { color: var(--k-text-muted); }
    @media (max-width: 560px) { .theme-grid, .theme-color-grid { grid-template-columns: 1fr; } }
  `;
  document.head.append(style);
}

function systemTheme() {
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? PRESETS.dark : PRESETS.light;
}

function createId() {
  return globalThis.crypto?.randomUUID?.() || `custom-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function Appearance({ ctx }) {
  const [config, setConfig] = useState(() => configFrom(ctx));
  const [editing, setEditing] = useState(null);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const activeTheme = config.activeId === 'system'
    ? systemTheme()
    : config.custom.find((theme) => theme.id === config.activeId) || PRESETS[config.activeId] || PRESETS.dark;

  const persist = (next) => {
    setConfig(next);
    ctx.state.settings.value = {
      ...ctx.state.settings.value,
      plugins: { ...ctx.state.settings.value.plugins, themes: next },
    };
    ctx.platform.storage.set('klatch.settings.v1', ctx.state.settings.value);
  };
  const preview = (theme) => applyTheme(theme);
  const choose = (id) => {
    const next = { ...config, activeId: id };
    persist(next);
    const theme = id === 'system' ? systemTheme() : next.custom.find((item) => item.id === id) || PRESETS[id];
    if (theme) preview(theme);
  };
  const updateDraft = (key, value) => {
    const next = { ...editing, [key]: value };
    setEditing(next);
    preview(next);
  };
  const updateColor = (key, value) => updateDraft('colors', { ...editing.colors, [key]: value });
  const beginCustomize = () => {
    const source = { ...activeTheme, colors: { ...activeTheme.colors } };
    const custom = { ...source, id: `custom-${createId()}`, name: `${activeTheme.name} (custom)` };
    setEditing(custom);
    choose(custom.id);
    persist({ ...config, activeId: custom.id, custom: [...config.custom, custom] });
    preview(custom);
  };
  const save = () => {
    const result = validateTheme(editing);
    if (!result.ok) return;
    const next = { ...config, activeId: result.theme.id, custom: [...config.custom.filter((item) => item.id !== result.theme.id), result.theme] };
    persist(next);
    setEditing(null);
    preview(result.theme);
  };
  const removeTheme = (id) => {
    const next = { ...config, custom: config.custom.filter((theme) => theme.id !== id), activeId: config.activeId === id ? 'system' : config.activeId };
    persist(next);
    setEditing(null);
    preview(next.activeId === 'system' ? systemTheme() : PRESETS[next.activeId] || systemTheme());
  };
  const exportTheme = async (theme) => {
    const json = JSON.stringify(theme, null, 2);
    try { await navigator.clipboard?.writeText(json); } catch {}
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `klatch-theme-${theme.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
    ctx.toast('Theme JSON copied and downloaded', { kind: 'success' });
  };
  const importTheme = (text) => {
    setImportText(text);
    if (!text.trim()) return;
    try {
      const result = validateTheme(JSON.parse(text));
      if (!result.ok) { setImportError(result.errors.join(', ')); return; }
      const theme = { ...result.theme, id: result.theme.id.startsWith('custom-') ? result.theme.id : `custom-${createId()}` };
      const next = { ...config, activeId: theme.id, custom: [...config.custom.filter((item) => item.id !== theme.id), theme] };
      persist(next);
      setEditing(theme);
      setImportError('');
      preview(theme);
    } catch (error) {
      setImportError(error instanceof SyntaxError ? 'Invalid JSON' : String(error.message || error));
    }
  };

  useEffect(() => {
    const applyActive = () => {
      const saved = configFrom(ctx);
      const theme = saved.activeId === 'system'
        ? systemTheme()
        : saved.custom.find((item) => item.id === saved.activeId) || PRESETS[saved.activeId] || PRESETS.dark;
      applyTheme(theme);
    };
    applyActive();
    if (config.activeId !== 'system') return;
    const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    media.addEventListener?.('change', applyActive);
    return () => media.removeEventListener?.('change', applyActive);
  }, [config.activeId]);

  return html`<section class="settings-content theme-settings">
    <h2>Appearance</h2>
    <p class="theme-intro">Choose a palette, or make one that feels like yours.</p>
    <div class="theme-grid">
      <button class=${`theme-card ${config.activeId === 'system' ? 'selected' : ''}`} onClick=${() => choose('system')}>
        <span class="theme-swatches"><i style="background:var(--k-bg)"></i><i style="background:var(--k-accent)"></i><i style="background:var(--k-bubble-other)"></i></span>
        <strong>System</strong><small>Follows your device</small>
      </button>
      ${presetList.map((theme) => html`<button class=${`theme-card ${config.activeId === theme.id ? 'selected' : ''}`} onClick=${() => choose(theme.id)}>
        <span class="theme-swatches">${[theme.colors.bg, theme.colors.accent, theme.colors.bubbleOther].map((color) => html`<i style=${{ background: color }}></i>`)}</span>
        <strong>${theme.name}</strong><small>${theme.base === 'dark' ? 'Dark' : 'Light'} palette</small>
      </button>`)}
      ${config.custom.map((theme) => html`<button class=${`theme-card ${config.activeId === theme.id ? 'selected' : ''}`} onClick=${() => choose(theme.id)}>
        <span class="theme-swatches">${[theme.colors.bg, theme.colors.accent, theme.colors.bubbleOther].map((color) => html`<i style=${{ background: color }}></i>`)}</span>
        <strong>${theme.name}</strong><small>Custom theme</small>
      </button>`)}
    </div>
    <div class="theme-tools">
      <button class="button secondary" onClick=${beginCustomize}>Customize current</button>
      <label class="button secondary theme-file">Import file<input type="file" accept="application/json,.json" onChange=${async (event) => { const file = event.currentTarget.files?.[0]; if (file) importTheme(await file.text()); event.currentTarget.value = ''; }} /></label>
      <button class="button secondary" onClick=${() => exportTheme(activeTheme)}>Export active</button>
    </div>
    <label class="theme-import-label">Import theme JSON<textarea rows="3" value=${importText} onInput=${(event) => importTheme(event.currentTarget.value)} placeholder="Paste a Klatch theme JSON object"></textarea></label>
    ${importError && html`<p class="theme-error" role="alert">${importError}</p>`}
    ${editing && html`<div class="theme-editor">
      <div class="theme-editor-heading"><div><p class="eyebrow">Theme editor</p><h3>${editing.name}</h3></div><button class="text-button" onClick=${() => { setEditing(null); preview(activeTheme); }}>Cancel</button></div>
      <label class="setting-row">Name<input type="text" value=${editing.name} onInput=${(event) => updateDraft('name', event.currentTarget.value)} /></label>
      <div class="theme-color-grid">${Object.entries(tokenLabels).map(([token, label]) => html`<label class="theme-color-row"><span>${label}</span><input aria-label=${label} type="color" value=${/^#[0-9a-f]{6}$/i.test(editing.colors[token]) ? editing.colors[token] : '#000000'} onInput=${(event) => updateColor(token, event.currentTarget.value)} /><code>${editing.colors[token]}</code></label>`)}</div>
      <label class="setting-row">Font<select value=${editing.font} onChange=${(event) => updateDraft('font', event.currentTarget.value)}>${Object.keys(FONT_STACKS).map((font) => html`<option value=${font}>${font}</option>`)}</select></label>
      <label class="setting-row theme-radius">Bubble radius <input type="range" min="0" max="24" value=${editing.radius} onInput=${(event) => updateDraft('radius', Number(event.currentTarget.value))} /><output>${editing.radius}px</output></label>
      <label class="theme-import-label">Custom CSS<textarea rows="6" value=${editing.customCss} onInput=${(event) => updateDraft('customCss', event.currentTarget.value)} placeholder="/* Optional CSS overrides */"></textarea></label>
      <div class="theme-tools"><button class="button primary" onClick=${save}>Save theme</button><button class="button secondary" onClick=${() => exportTheme(editing)}>Export</button>${editing.id.startsWith('custom-') && html`<button class="button danger" onClick=${() => removeTheme(editing.id)}>Delete</button>`}</div>
    </div>`}
  </section>`;
}

export default definePlugin({
  id: 'themes', name: 'Appearance', description: 'Choose and customize the Klatch color theme',
  setup(ctx) {
    installPanelStyles();
    const initial = configFrom(ctx);
    applyTheme(initial.activeId === 'system'
      ? systemTheme()
      : initial.custom.find((theme) => theme.id === initial.activeId) || PRESETS[initial.activeId] || PRESETS.dark);
    ctx.ui.settingsPanel({ id: 'appearance', title: 'Appearance', order: 1, Component: () => html`<${Appearance} ctx=${ctx} />` });
    let media;
    const updateSystemTheme = () => {
      if (configFrom(ctx).activeId === 'system') applyTheme(systemTheme());
    };
    media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener?.('change', updateSystemTheme);
    const onSettings = ctx.events?.on?.('settings:changed', updateSystemTheme);
    return () => { media?.removeEventListener?.('change', updateSystemTheme); onSettings?.(); };
  },
});
