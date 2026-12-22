import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSystemThemeFromMatch,
  resolveTheme,
  serializeThemePreference,
} from './theme-logic.ts';

test('defaults to light when no preference is stored and system is light or unknown', () => {
  assert.deepEqual(resolveTheme(null, false), {
    theme: 'light',
    clearStoredOverride: false,
  });
  assert.deepEqual(resolveTheme(undefined, undefined), {
    theme: 'light',
    clearStoredOverride: false,
  });
  assert.equal(getSystemThemeFromMatch(null), 'light');
});

test('automatically follows dark mode when phone/OS is set to dark and no override exists', () => {
  assert.deepEqual(resolveTheme(null, true), {
    theme: 'dark',
    clearStoredOverride: false,
  });
});

test('preserves manual user override while phone/OS setting stays unchanged', () => {
  const darkOverrideOnLightPhone = serializeThemePreference('dark', 'light');
  assert.deepEqual(resolveTheme(darkOverrideOnLightPhone, false), {
    theme: 'dark',
    clearStoredOverride: false,
  });

  const lightOverrideOnDarkPhone = serializeThemePreference('light', 'dark');
  assert.deepEqual(resolveTheme(lightOverrideOnDarkPhone, true), {
    theme: 'light',
    clearStoredOverride: false,
  });
});

test('automatically switches to phone/OS mode and clears override once phone setting changes', () => {
  // User manually chose dark while phone was light; later user changed phone to dark
  const darkOnLight = serializeThemePreference('dark', 'light');
  assert.deepEqual(resolveTheme(darkOnLight, true), {
    theme: 'dark',
    clearStoredOverride: true,
  });

  // User manually chose light while phone was dark; later user changed phone to light
  const lightOnDark = serializeThemePreference('light', 'dark');
  assert.deepEqual(resolveTheme(lightOnDark, false), {
    theme: 'light',
    clearStoredOverride: true,
  });
});

test('clears malformed or legacy raw string values and falls back to system/light default', () => {
  assert.deepEqual(resolveTheme('dark', false), {
    theme: 'light',
    clearStoredOverride: true,
  });
  assert.deepEqual(resolveTheme('{broken-json', false), {
    theme: 'light',
    clearStoredOverride: true,
  });
  assert.deepEqual(resolveTheme(JSON.stringify({ mode: 'invalid' }), true), {
    theme: 'dark',
    clearStoredOverride: true,
  });
});
