import React from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';

import {
  LEGACY_THEME_STORAGE_KEY,
  THEME_PREF_STORAGE_KEY,
  getSystemThemeFromMatch,
  resolveTheme,
  serializeThemePreference,
  type ThemeMode,
} from './theme-logic';

export type { ThemeMode };

const LIQUID_TRANSITION_MS = 960;

interface SplashOrigin {
  x: number;
  y: number;
}

interface SplashRippleState {
  id: number;
  x: number;
  y: number;
  toTheme: ThemeMode;
}

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode, origin?: SplashOrigin) => void;
  toggleTheme: (eventOrOrigin?: React.MouseEvent<HTMLElement> | SplashOrigin) => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
});

function readSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getCurrentSystemTheme(): ThemeMode {
  return getSystemThemeFromMatch(readSystemPrefersDark());
}

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  let storedRaw: string | null = null;
  try {
    storedRaw = window.localStorage.getItem(THEME_PREF_STORAGE_KEY);
    // Clean up legacy auto-saved key that defaulted to dark
    window.localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  const { theme, clearStoredOverride } = resolveTheme(storedRaw, readSystemPrefersDark());
  if (clearStoredOverride) {
    clearThemeOverride();
  }
  return theme;
}

function applyThemeToDocument(theme: ThemeMode) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  if (theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
  }
}

function saveThemeOverride(theme: ThemeMode) {
  try {
    window.localStorage.setItem(
      THEME_PREF_STORAGE_KEY,
      serializeThemePreference(theme, getCurrentSystemTheme())
    );
  } catch {
    // ignore storage errors
  }
}

function clearThemeOverride() {
  try {
    window.localStorage.removeItem(THEME_PREF_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function resolveOrigin(
  input?: React.MouseEvent<HTMLElement> | SplashOrigin
): SplashOrigin {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  if (input && 'currentTarget' in input && input.currentTarget) {
    const rect = input.currentTarget.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  }
  if (input && 'x' in input && 'y' in input) {
    return { x: input.x, y: input.y };
  }
  return { x: window.innerWidth * 0.85, y: 40 };
}

/**
 * Generates an organic multi-lobe polar polygon simulating a flowing liquid wave crest
 * expanding outward from (cx, cy).
 */
function buildLiquidPolygon(
  cx: number,
  cy: number,
  baseRadius: number,
  amplitude: number,
  phase: number,
  points = 160
): string {
  const coords: string[] = [];
  for (let i = 0; i < points; i++) {
    const theta = (i / points) * Math.PI * 2;
    const harmonic =
      0.58 * Math.sin(theta * 3 + phase) +
      0.30 * Math.cos(theta * 5 - phase * 1.2) +
      0.12 * Math.sin(theta * 7 + phase * 0.75);
    const r = Math.max(0, baseRadius * (1 + amplitude * harmonic));
    const px = cx + Math.cos(theta) * r;
    const py = cy + Math.sin(theta) * r;
    coords.push(`${px.toFixed(1)}px ${py.toFixed(1)}px`);
  }
  return `polygon(${coords.join(', ')})`;
}

/**
 * Builds keyframe sequence for a natural liquid splash surge:
 * fast initial burst, rolling organic wave front, smooth curtain settle.
 */
function buildLiquidKeyframes(cx: number, cy: number, maxRadius: number): Keyframe[] {
  const steps = 20;
  const frames: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Smooth water surge easing (snappy burst + flowing deceleration)
    const eased = 1 - Math.pow(1 - t, 2.4);
    const radius = maxRadius * eased;
    // Silky rolling liquid lobes mid-splash, smooth curtain settle at 100%
    const env = Math.sin(t * Math.PI);
    const amp = t === 0 ? 0.12 : t === 1 ? 0 : 0.03 + 0.095 * env;
    const phase = t * Math.PI * 2.2;

    frames.push({
      clipPath: buildLiquidPolygon(cx, cy, radius, amp, phase),
      offset: t,
    });
  }

  return frames;
}

const DROPLET_ANGLES = [
  { deg: -155, dist: 96, size: 7, delay: 0.04 },
  { deg: -120, dist: 122, size: 5.5, delay: 0.08 },
  { deg: -72, dist: 88, size: 6, delay: 0.02 },
  { deg: -28, dist: 112, size: 4.5, delay: 0.1 },
  { deg: 18, dist: 128, size: 6.5, delay: 0.06 },
  { deg: 58, dist: 94, size: 5, delay: 0.11 },
  { deg: 108, dist: 118, size: 7.5, delay: 0.05 },
  { deg: 145, dist: 104, size: 5, delay: 0.09 },
  { deg: 178, dist: 136, size: 6, delay: 0.03 },
];

/**
 * Decorative water splash ring + outward droplets radiating from the click origin.
 * Rendered as a lightweight fixed non-blocking overlay during theme transitions.
 */
function LiquidOriginBurst({ ripple }: { ripple: SplashRippleState | null }) {
  if (!ripple) return null;
  const isToLight = ripple.toTheme === 'light';

  return (
    <div
      key={ripple.id}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {/* Expanding double concentric water ripple ring */}
      <span
        style={{
          left: ripple.x,
          top: ripple.y,
        }}
        className={`rsa-liquid-ring ${isToLight ? 'rsa-liquid-ring-light' : 'rsa-liquid-ring-dark'}`}
      />
      <span
        style={{
          left: ripple.x,
          top: ripple.y,
          animationDelay: '110ms',
        }}
        className={`rsa-liquid-ring rsa-liquid-ring-secondary ${
          isToLight ? 'rsa-liquid-ring-light' : 'rsa-liquid-ring-dark'
        }`}
      />
      {/* Micro liquid droplets splashing radially */}
      {DROPLET_ANGLES.map((d, idx) => {
        const rad = (d.deg * Math.PI) / 180;
        const dx = Math.cos(rad) * d.dist;
        const dy = Math.sin(rad) * d.dist;
        return (
          <span
            key={idx}
            style={
              {
                left: ripple.x,
                top: ripple.y,
                width: d.size,
                height: d.size,
                '--drop-x': `${dx.toFixed(1)}px`,
                '--drop-y': `${dy.toFixed(1)}px`,
                animationDelay: `${d.delay}s`,
              } as React.CSSProperties
            }
            className={`rsa-liquid-droplet ${
              isToLight ? 'rsa-liquid-droplet-light' : 'rsa-liquid-droplet-dark'
            }`}
          />
        );
      })}
    </div>
  );
}

/**
 * Fallback full-screen SVG liquid curtain wave used only when document.startViewTransition
 * is unavailable in older browsers.
 */
function LiquidFallbackCurtain({ ripple }: { ripple: SplashRippleState | null }) {
  if (!ripple) return null;
  const isToLight = ripple.toTheme === 'light';
  const maxR =
    Math.hypot(
      Math.max(ripple.x, window.innerWidth - ripple.x),
      Math.max(ripple.y, window.innerHeight - ripple.y)
    ) * 1.25;

  return (
    <div
      key={`fb-${ripple.id}`}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9998] overflow-hidden"
    >
      <span
        style={
          {
            left: ripple.x,
            top: ripple.y,
            width: maxR * 2,
            height: maxR * 2,
            background: isToLight
              ? 'radial-gradient(circle, rgba(246,246,248,0.96) 0%, rgba(255,255,255,0.92) 60%, rgba(245,166,35,0.35) 90%, transparent 100%)'
              : 'radial-gradient(circle, rgba(20,20,20,0.97) 0%, rgba(20,20,20,0.92) 60%, rgba(232,67,136,0.38) 90%, transparent 100%)',
          } as React.CSSProperties
        }
        className="rsa-fallback-wave"
      />
    </div>
  );
}

type DocumentWithVT = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    const initial = readInitialTheme();
    applyThemeToDocument(initial);
    return initial;
  });

  const [burst, setBurst] = React.useState<SplashRippleState | null>(null);
  const [fallbackWave, setFallbackWave] = React.useState<SplashRippleState | null>(null);
  const isTransitioningRef = React.useRef(false);
  const themeRef = React.useRef<ThemeMode>(theme);
  const burstTimerRef = React.useRef<number | null>(null);
  const seqRef = React.useRef(0);

  React.useEffect(() => {
    themeRef.current = theme;
    applyThemeToDocument(theme);
  }, [theme]);

  React.useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const triggerBurst = React.useCallback((x: number, y: number, toTheme: ThemeMode, withFallback = false) => {
    const id = ++seqRef.current;
    const state: SplashRippleState = { id, x, y, toTheme };
    setBurst(state);
    if (withFallback) {
      setFallbackWave(state);
    }
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    burstTimerRef.current = window.setTimeout(() => {
      setBurst((curr) => (curr && curr.id === id ? null : curr));
      setFallbackWave((curr) => (curr && curr.id === id ? null : curr));
    }, LIQUID_TRANSITION_MS + 180);
  }, []);

  const runLiquidTransition = React.useCallback(
    (
      next: ThemeMode,
      originInput?: React.MouseEvent<HTMLElement> | SplashOrigin,
      persistOverride = true
    ) => {
      if (next === themeRef.current || isTransitioningRef.current) return;

      const persistPreference = () => {
        if (persistOverride) {
          saveThemeOverride(next);
        } else {
          clearThemeOverride();
        }
      };

      if (typeof window === 'undefined' || prefersReducedMotion()) {
        applyThemeToDocument(next);
        persistPreference();
        themeRef.current = next;
        setThemeState(next);
        return;
      }

      const { x, y } = resolveOrigin(originInput);
      const maxRadius =
        Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) * 1.38;

      const root = document.documentElement;
      root.style.setProperty('--theme-origin-x', `${x}px`);
      root.style.setProperty('--theme-origin-y', `${y}px`);
      root.style.setProperty('--theme-splash-radius', `${maxRadius}px`);

      const doc = document as DocumentWithVT;

      if (typeof doc.startViewTransition === 'function') {
        isTransitioningRef.current = true;
        root.classList.add('rsa-theme-splashing');
        root.setAttribute('data-theme-transition', next === 'dark' ? 'to-dark' : 'to-light');

        let vt: { ready: Promise<void>; finished: Promise<void> };
        try {
          vt = doc.startViewTransition(() => {
            flushSync(() => {
              applyThemeToDocument(next);
              persistPreference();
              themeRef.current = next;
              setThemeState(next);
            });
          });
        } catch {
          root.classList.remove('rsa-theme-splashing');
          root.removeAttribute('data-theme-transition');
          isTransitioningRef.current = false;
          applyThemeToDocument(next);
          persistPreference();
          themeRef.current = next;
          setThemeState(next);
          triggerBurst(x, y, next, true);
          return;
        }

        // Drive an organic wavy liquid curtain reveal across the real live theme snapshot
        vt.ready
          .then(() => {
            const keyframes = buildLiquidKeyframes(x, y, maxRadius);
            document.documentElement.animate(keyframes, {
              duration: LIQUID_TRANSITION_MS,
              easing: 'linear',
              pseudoElement: '::view-transition-new(root)',
              fill: 'forwards',
            });
          })
          .catch(() => {
            // graceful fallback if pseudo-element animation isn't supported
          });

        vt.finished
          .finally(() => {
            root.classList.remove('rsa-theme-splashing');
            root.removeAttribute('data-theme-transition');
            isTransitioningRef.current = false;
            triggerBurst(x, y, next, false);
          });
        return;
      }

      // Fallback for browsers without View Transitions API
      isTransitioningRef.current = true;
      triggerBurst(x, y, next, true);
      window.setTimeout(() => {
        applyThemeToDocument(next);
        persistPreference();
        themeRef.current = next;
        setThemeState(next);
      }, 240);
      window.setTimeout(() => {
        isTransitioningRef.current = false;
      }, LIQUID_TRANSITION_MS);
    },
    [triggerBurst]
  );

  // Automatically follow live phone/OS light/dark mode changes
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');

    const handleSystemChange = (event: MediaQueryListEvent) => {
      const next: ThemeMode = getSystemThemeFromMatch(event.matches);
      clearThemeOverride();
      if (next === themeRef.current) return;
      if (isTransitioningRef.current || prefersReducedMotion()) {
        applyThemeToDocument(next);
        themeRef.current = next;
        setThemeState(next);
        return;
      }
      runLiquidTransition(next, undefined, false);
    };

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleSystemChange);
      return () => mql.removeEventListener('change', handleSystemChange);
    }
    // Older Safari / mobile WebView fallback
    mql.addListener(handleSystemChange);
    return () => mql.removeListener(handleSystemChange);
  }, [runLiquidTransition]);

  const setTheme = React.useCallback(
    (next: ThemeMode, origin?: SplashOrigin) => {
      runLiquidTransition(next, origin);
    },
    [runLiquidTransition]
  );

  const toggleTheme = React.useCallback(
    (eventOrOrigin?: React.MouseEvent<HTMLElement> | SplashOrigin) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      runLiquidTransition(next, eventOrOrigin);
    },
    [theme, runLiquidTransition]
  );

  const value = React.useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <LiquidFallbackCurtain ripple={fallbackWave} />
      <LiquidOriginBurst ripple={burst} />
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return React.useContext(ThemeContext);
}

/**
 * Compact dark/light mode toggle button matching the matte obsidian / crisp white studio UI.
 * Triggers a liquid water curtain splash originating directly from this button.
 */
export function ThemeToggleButton({
  className = '',
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      data-theme-toggle="true"
      className={`group relative inline-flex shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border border-white/15 bg-white/[0.06] text-xs font-medium text-white transition-all active:scale-90 hover:border-white/40 hover:bg-white/[0.12] ${
        showLabel ? 'px-3.5 py-2' : 'h-9 w-9'
      } ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4 text-[#F5A623] transition-transform duration-500 group-hover:rotate-45" />
          {showLabel && <span>Light</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-[#E84388] transition-transform duration-500 group-hover:-rotate-12" />
          {showLabel && <span>Dark</span>}
        </>
      )}
    </button>
  );
}
