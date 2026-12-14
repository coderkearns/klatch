import { signal } from './ui/h.js';

export const registryNames = [
  'attachmentRenderer', 'inlineRenderer', 'linkPreviewRenderer', 'reactionRenderer', 'avatarAction', 'messageAction', 'composerAction', 'composerSendOption',
  'composerAccessory', 'conversationPanel', 'conversationBanner', 'sidebarSection', 'settingsPanel',
];
export const registries = Object.fromEntries(registryNames.map((name) => [name, signal([])]));
export const dialogRequest = signal(null);

export function definePlugin(plugin) {
  if (!plugin || typeof plugin.id !== 'string' || typeof plugin.setup !== 'function') throw new TypeError('A plugin needs an id and setup(ctx)');
  return plugin;
}

export function initPlugins(list, ctx) {
  const cleanups = [];
  const registrationOrder = new Map();
  let order = 0;
  const register = (kind, entry) => {
    if (!registries[kind]) throw new Error(`Unknown plugin registry: ${kind}`);
    const item = typeof entry === 'function' ? { Component: entry } : entry;
    if (!item || typeof item.id !== 'string') throw new TypeError(`${kind} registrations need an id`);
    const current = registries[kind].value.filter((value) => value.id !== item.id);
    registrationOrder.set(`${kind}:${item.id}`, order++);
    current.push({ ...item, order: item.order ?? 100, __registrationOrder: registrationOrder.get(`${kind}:${item.id}`) });
    current.sort((a, b) => a.order - b.order || a.__registrationOrder - b.__registrationOrder);
    registries[kind].value = current;
    return () => { registries[kind].value = registries[kind].value.filter((value) => value.id !== item.id); };
  };
  const hooks = { beforeSend: [] };
  const pluginContext = {
    ...ctx,
    hooks: { beforeSend(fn) { if (typeof fn !== 'function') throw new TypeError('beforeSend requires a function'); hooks.beforeSend.push(fn); return () => { const i = hooks.beforeSend.indexOf(fn); if (i >= 0) hooks.beforeSend.splice(i, 1); }; } },
    ui: {
      attachmentRenderer(type, Component) { return register('attachmentRenderer', { id: type, type, Component }); },
      inlineRenderer(type, Component) { return register('inlineRenderer', { id: type, type, Component }); },
      ...Object.fromEntries(registryNames.filter((kind) => !['attachmentRenderer', 'inlineRenderer'].includes(kind)).map((kind) => [kind, (entry) => register(kind, entry)])),
    },
  };
  pluginContext.ui.dialog = (Component, props = {}) => new Promise((resolve) => {
    dialogRequest.value = { Component, props, resolve };
  });
  ctx.hooks = pluginContext.hooks;
  ctx.ui = pluginContext.ui;
  ctx.dialog = pluginContext.ui.dialog;
  ctx.applyBeforeSend = async (draft, conversation) => {
    let output = draft;
    for (const transform of hooks.beforeSend) output = await transform(output, conversation);
    return output;
  };
  for (const plugin of list) {
    const current = {
      ...pluginContext,
      pluginId: plugin.id,
      settings: {
        get(key, fallback) { return ctx.state.settings.value.plugins?.[plugin.id]?.[key] ?? fallback; },
        set(key, value) {
          const settings = ctx.state.settings.value;
          ctx.state.settings.value = { ...settings, plugins: { ...settings.plugins, [plugin.id]: { ...settings.plugins?.[plugin.id], [key]: value } } };
          return ctx.platform.storage.set('klatch.settings.v1', ctx.state.settings.value);
        },
      },
    };
    const cleanup = plugin.setup(current);
    if (typeof cleanup === 'function') cleanups.push(cleanup);
  }
  return () => { for (const cleanup of cleanups.reverse()) cleanup(); for (const kind of registryNames) registries[kind].value = []; };
}
