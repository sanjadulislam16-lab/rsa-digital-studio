export type ThemeMode = 'dark' | 'light';

export const THEME_PREF_STORAGE_KEY = 'rsa_studio_theme_pref';
export const LEGACY_THEME_STORAGE_KEY = 'rsa_studio_theme';

export interface StoredThemePreference {
  mode: ThemeMode;
  systemAtSet: ThemeMode;
}

export interface ThemeResolution {
  theme: ThemeMode;
  clearStoredOverride: boolean;
}

export function getSystemThemeFromMatch(
  prefersDark: boolean | null | undefined
): ThemeMode {
  return prefersDark === true ? 'dark' : 'light';
}

export function serializeThemePreference(
  mode: ThemeMode,
  systemAtSet: ThemeMode
): string {
  const payload: StoredThemePreference = { mode, systemAtSet };
  return JSON.stringify(payload);
}

/**
 * Resolves the active theme on page load:
 * - Default fallback is always 'light' when no preference or dark OS mode is active.
 * - If the user has no manual override, automatically follows the device's light/dark setting.
 * - If the user manually toggled a theme earlier AND the device's OS setting has NOT changed
 *   since then, keeps the user's manual choice.
 * - If the device's OS setting changed since the user's last manual toggle, automatically
 *   switches to the device's new theme and clears the stale override.
 */
export function resolveTheme(
  storedRaw: string | null | undefined,
  systemPrefersDark: boolean | null | undefined
): ThemeResolution {
  const systemTheme = getSystemThemeFromMatch(systemPrefersDark);

  if (!storedRaw) {
    return { theme: systemTheme, clearStoredOverride: false };
  }

  try {
    const parsed = JSON.parse(storedRaw) as Partial<StoredThemePreference>;
    if (
      parsed &&
      (parsed.mode === 'light' || parsed.mode === 'dark') &&
      (parsed.systemAtSet === 'light' || parsed.systemAtSet === 'dark')
    ) {
      if (parsed.systemAtSet !== systemTheme) {
        return { theme: systemTheme, clearStoredOverride: true };
      }
      return { theme: parsed.mode, clearStoredOverride: false };
    }
  } catch {
    // Malformed storage entry; clear and fall back to device/default light theme
  }

  return { theme: systemTheme, clearStoredOverride: true };
}
