import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, toCssVars, validateTheme } from '../web/lib/theme.js';

test('every preset validates and contains every theme token', () => {
  const tokens = ['bg', 'bgElev', 'bgInput', 'border', 'text', 'textMuted', 'accent', 'accentText', 'bubbleMe', 'bubbleMeText', 'bubbleOther', 'bubbleOtherText', 'mention', 'link', 'danger', 'success', 'warning', 'unread', 'selection'];
  for (const theme of Object.values(PRESETS)) {
    const result = validateTheme(theme);
    assert.equal(result.ok, true, `${theme.id}: ${result.errors.join(', ')}`);
    assert.deepEqual(Object.keys(result.theme.colors), tokens);
  }
});

test('invalid colors are rejected with the token name', () => {
  const result = validateTheme({ ...PRESETS.dark, colors: { ...PRESETS.dark.colors, accent: 'blue' } });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('accent')));
  const empty = validateTheme({ ...PRESETS.dark, colors: { ...PRESETS.dark.colors, accent: '' } });
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.some((error) => error.includes('accent')));
});

test('missing colors use the matching base preset', () => {
  const result = validateTheme({ id: 'sparse', base: 'light', colors: { accent: '#abc' } });
  assert.equal(result.ok, true);
  assert.equal(result.theme.colors.bg, PRESETS.light.colors.bg);
  assert.equal(result.theme.colors.accent, '#abc');
});

test('theme CSS variables include tokens, font and clamped radius', () => {
  assert.equal(toCssVars(PRESETS.dracula)['--k-bg'], '#282a36');
  assert.equal(toCssVars(PRESETS.dracula)['--k-bubble-me-text'], '#282a36');
  assert.equal(toCssVars({ ...PRESETS.dark, font: 'mono', radius: 30 })['--k-radius'], '24px');
});
