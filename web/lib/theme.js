const TOKEN_NAMES = [
  'bg', 'bgElev', 'bgInput', 'border', 'text', 'textMuted', 'accent', 'accentText',
  'bubbleMe', 'bubbleMeText', 'bubbleOther', 'bubbleOtherText', 'mention', 'link',
  'danger', 'success', 'warning', 'unread', 'selection',
];

function preset(id, name, base, values) {
  return Object.freeze({
    id, name, base,
    colors: Object.freeze(Object.fromEntries(TOKEN_NAMES.map((token, index) => [token, values[index]]))),
    font: 'system', radius: 16, customCss: '',
  });
}

export const PRESETS = Object.freeze({
  light: preset('light', 'Light', 'light', ['#ffffff', '#f5f7fa', '#eef1f5', '#dde2e8', '#1d232a', '#6b7785', '#00aff0', '#ffffff', '#00aff0', '#ffffff', '#eef1f5', '#1d232a', '#0077c8', '#0077c8', '#d93848', '#1f9d55', '#c98a00', '#00aff0', '#e3f4fd']),
  dark: preset('dark', 'Dark', 'dark', ['#15181c', '#1d2126', '#262b31', '#2f353c', '#e7eaee', '#8b96a3', '#29b6f6', '#0b0d10', '#1e88c7', '#ffffff', '#262b31', '#e7eaee', '#5cc8ff', '#5cc8ff', '#ff5c6c', '#3ecf7a', '#f0b429', '#29b6f6', '#23303b']),
  dracula: preset('dracula', 'Dracula', 'dark', ['#282a36', '#21222c', '#343746', '#44475a', '#f8f8f2', '#6272a4', '#bd93f9', '#282a36', '#bd93f9', '#282a36', '#44475a', '#f8f8f2', '#ff79c6', '#8be9fd', '#ff5555', '#50fa7b', '#f1fa8c', '#ff79c6', '#44475a']),
  nord: preset('nord', 'Nord', 'dark', ['#2e3440', '#3b4252', '#434c5e', '#4c566a', '#eceff4', '#7b88a1', '#88c0d0', '#2e3440', '#5e81ac', '#eceff4', '#3b4252', '#eceff4', '#b48ead', '#88c0d0', '#bf616a', '#a3be8c', '#ebcb8b', '#88c0d0', '#434c5e']),
  'solarized-dark': preset('solarized-dark', 'Solarized Dark', 'dark', ['#002b36', '#073642', '#073642', '#586e75', '#93a1a1', '#657b83', '#268bd2', '#fdf6e3', '#268bd2', '#fdf6e3', '#073642', '#93a1a1', '#d33682', '#2aa198', '#dc322f', '#859900', '#b58900', '#cb4b16', '#073642']),
  'solarized-light': preset('solarized-light', 'Solarized Light', 'light', ['#fdf6e3', '#eee8d5', '#eee8d5', '#93a1a1', '#586e75', '#93a1a1', '#268bd2', '#fdf6e3', '#268bd2', '#fdf6e3', '#eee8d5', '#586e75', '#d33682', '#2aa198', '#dc322f', '#859900', '#b58900', '#cb4b16', '#eee8d5']),
  'gruvbox-dark': preset('gruvbox-dark', 'Gruvbox Dark', 'dark', ['#282828', '#32302f', '#3c3836', '#504945', '#ebdbb2', '#a89984', '#fabd2f', '#282828', '#458588', '#fbf1c7', '#3c3836', '#ebdbb2', '#d3869b', '#83a598', '#fb4934', '#b8bb26', '#fabd2f', '#fe8019', '#504945']),
  'catppuccin-mocha': preset('catppuccin-mocha', 'Catppuccin Mocha', 'dark', ['#1e1e2e', '#181825', '#313244', '#45475a', '#cdd6f4', '#a6adc8', '#cba6f7', '#11111b', '#cba6f7', '#11111b', '#313244', '#cdd6f4', '#f5c2e7', '#89b4fa', '#f38ba8', '#a6e3a1', '#f9e2af', '#fab387', '#313244']),
});

export const FONT_STACKS = Object.freeze({
  system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  rounded: 'ui-rounded, "SF Pro Rounded", system-ui',
  mono: 'ui-monospace, SFMono-Regular, monospace',
  serif: 'ui-serif, Georgia, serif',
});

const COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FONTS = new Set(Object.keys(FONT_STACKS));

export function validateTheme(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['Theme must be an object'], theme: null };
  }
  const base = input.base == null || input.base === 'dark' || input.base === 'light' ? input.base || 'dark' : 'dark';
  if (input.base != null && input.base !== 'dark' && input.base !== 'light') errors.push('Invalid base');
  const fallback = PRESETS[base];
  const colorsIn = input.colors && typeof input.colors === 'object' && !Array.isArray(input.colors) ? input.colors : {};
  const colors = {};
  for (const token of TOKEN_NAMES) {
    const value = colorsIn[token];
    if (!Object.hasOwn(colorsIn, token)) colors[token] = fallback.colors[token];
    else if (typeof value === 'string' && COLOR_PATTERN.test(value)) colors[token] = value;
    else {
      errors.push(`Invalid color for ${token}`);
      colors[token] = fallback.colors[token];
    }
  }
  const font = input.font == null ? 'system' : input.font;
  if (typeof font !== 'string' || !FONTS.has(font)) errors.push('Invalid font');
  const radius = input.radius == null ? fallback.radius : Number(input.radius);
  if (!Number.isFinite(radius)) errors.push('Invalid radius');
  const theme = {
    id: typeof input.id === 'string' && input.id ? input.id : 'custom',
    name: typeof input.name === 'string' && input.name ? input.name : 'Custom',
    base, colors, font: FONTS.has(font) ? font : 'system',
    radius: Number.isFinite(radius) ? Math.max(0, Math.min(24, radius)) : fallback.radius,
    customCss: typeof input.customCss === 'string' ? input.customCss : '',
  };
  return { ok: errors.length === 0, errors, theme };
}

export function toCssVars(theme) {
  const vars = {};
  for (const [token, value] of Object.entries(theme.colors || {})) {
    vars[`--k-${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`] = value;
  }
  vars['--k-font'] = FONT_STACKS[theme.font] || FONT_STACKS.system;
  vars['--k-radius'] = `${Math.max(0, Math.min(24, Number(theme.radius) || 0))}px`;
  return vars;
}
