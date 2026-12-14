import React from 'react';
import { MotionConfig } from 'motion/react';
import type {
  AuthUser,
  PortfolioProject,
  ServiceItem,
  TeamMember,
  Testimonial,
  WebsiteSettings,
} from './types/studio';
import { PublicSite } from './components/public/PublicSite';
import type { AdminBootstrapPayload } from './components/admin/AdminShell';
import { FullScreenLoader } from './components/common/LoadingSpinner';

const AdminAuthView = React.lazy(() =>
  import('./components/admin/AdminAuthView').then((m) => ({ default: m.AdminAuthView }))
);
const AdminShell = React.lazy(() =>
  import('./components/admin/AdminShell').then((m) => ({ default: m.AdminShell }))
);

interface PublicSiteData {
  settings: WebsiteSettings;
  services: ServiceItem[];
  portfolio: PortfolioProject[];
  team: TeamMember[];
  testimonials: Testimonial[];
}

const AUTH_TOKEN_STORAGE_KEY = 'rsa_admin_token';

function readStoredAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

function writeStoredAuthToken(token: string | null) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

export default function App() {
  const [route, setRoute] = React.useState<'public' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'public'
  );
  const [publicData, setPublicData] = React.useState<PublicSiteData | null>(null);
  const [publicError, setPublicError] = React.useState('');

  const [authToken, setAuthToken] = React.useState<string | null>(() => readStoredAuthToken());
  const [setupRequired, setSetupRequired] = React.useState<boolean>(false);
  const [authStatusLoading, setAuthStatusLoading] = React.useState<boolean>(false);
  const [authStatusError, setAuthStatusError] = React.useState<string>('');
  const [ephemeralWarning, setEphemeralWarning] = React.useState<boolean>(false);
  const [storageDiagnostic, setStorageDiagnostic] = React.useState<{
    reason: 'connected' | 'placeholder_password' | 'invalid_format' | 'supabase_rest_only' | 'missing_env';
    envVarName: string | null;
  } | null>(null);
  const [adminData, setAdminData] = React.useState<AdminBootstrapPayload | null>(null);
  const [adminLoading, setAdminLoading] = React.useState(false);

  const loadPublicSite = React.useCallback(async () => {
    try {
      const res = await fetch('/api/public/site');
      if (!res.ok) throw new Error('Failed to load site data.');
      const data = (await res.json()) as PublicSiteData;
      setPublicData(data);
    } catch {
      setPublicError('RSA Digital Studio লোড করা সম্ভব হচ্ছে না।');
    }
  }, []);

  React.useEffect(() => {
    loadPublicSite();
  }, [loadPublicSite]);

  React.useEffect(() => {
    if (route !== 'public') return;
    try {
      const storageKey = 'rsa_visitor_session';
      let sessionKey = window.sessionStorage.getItem(storageKey) || '';
      if (!sessionKey) {
        sessionKey = `vis-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        window.sessionStorage.setItem(storageKey, sessionKey);
      }
      if (!window.sessionStorage.getItem('rsa_visit_tracked')) {
        window.sessionStorage.setItem('rsa_visit_tracked', '1');
        fetch('/api/public/track-visit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionKey,
            sourcePage: window.location.pathname || '/',
            referrer: document.referrer || '',
          }),
        }).catch(() => {});
      }
    } catch {
      // ignore sessionStorage restrictions
    }
  }, [route]);

  React.useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'public');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigateTo(target: 'public' | 'admin') {
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const clearSession = React.useCallback(() => {
    writeStoredAuthToken(null);
    setAuthToken(null);
    setAdminData(null);
  }, []);

  const apiFetch = React.useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        clearSession();
      }
      return res;
    },
    [authToken, clearSession]
  );

  const loadAdminBootstrap = React.useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? authToken;
      if (!token) return;
      setAdminLoading(true);
      try {
        const res = await fetch('/api/admin/bootstrap', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          clearSession();
          return;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setAuthStatusError(data.error || 'Could not connect to database.');
          return;
        }
        setAuthStatusError('');
        const payload = (await res.json()) as AdminBootstrapPayload;
        setAdminData(payload);
      } catch {
        setAuthStatusError('Network error while loading workspace.');
      } finally {
        setAdminLoading(false);
      }
    },
    [authToken, clearSession]
  );

  React.useEffect(() => {
    if (route === 'admin' && authToken && !adminData && !adminLoading && !authStatusError) {
      void loadAdminBootstrap(authToken);
    }
  }, [route, authToken, adminData, adminLoading, authStatusError, loadAdminBootstrap]);

  React.useEffect(() => {
    if (route === 'admin' && !authToken) {
      setAuthStatusLoading(true);
      setAuthStatusError('');
      fetch('/api/auth/status')
        .then(async (r) => {
          const d = await r.json().catch(() => ({}));
          if (!r.ok) {
            setAuthStatusError(d.error || 'Database connection error.');
            setSetupRequired(false);
          } else {
            setSetupRequired(Boolean(d.setupRequired));
            setEphemeralWarning(Boolean(d.ephemeralWarning));
            setStorageDiagnostic(d.storageDiagnostic || null);
          }
        })
        .catch(() => {
          setAuthStatusError('Unable to reach authentication server.');
        })
        .finally(() => {
          setAuthStatusLoading(false);
        });
    }
  }, [route, authToken]);

  async function handleAuthenticated(token: string, _user: AuthUser) {
    writeStoredAuthToken(token);
    setAuthToken(token);
    setSetupRequired(false);
    setAuthStatusError('');
    await loadAdminBootstrap(token);
  }

  async function handleAdminReload() {
    await Promise.all([loadAdminBootstrap(), loadPublicSite()]);
  }

  function handleSignOut() {
    try {
      window.sessionStorage.removeItem('rsa_admin_active_section');
    } catch {
      // ignore storage restrictions
    }
    clearSession();
  }

  if (route === 'admin') {
    const adminFallback = (
      <FullScreenLoader
        message="RSA Digital Studio ওয়ার্কস্পেস লোড হচ্ছে..."
        submessage="অ্যাডমিন প্যানেল প্রস্তুত করা হচ্ছে"
      />
    );
    return (
      <MotionConfig reducedMotion="user">
        <React.Suspense fallback={adminFallback}>
          {!authToken ? (
            authStatusLoading ? (
              adminFallback
            ) : (
              <AdminAuthView
                setupRequired={setupRequired}
                ephemeralWarning={ephemeralWarning}
                storageDiagnostic={storageDiagnostic}
                statusError={authStatusError}
                onAuthenticated={handleAuthenticated}
                onBackToSite={() => navigateTo('public')}
              />
            )
          ) : !adminData ? (
            authStatusError && !adminLoading ? (
              <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#111111] via-[#181715] to-[#1D1C19] p-6 text-center text-[#F2EFE9]">
                <p className="text-sm text-[#E8704D]">{authStatusError}</p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStatusError('');
                      void loadAdminBootstrap();
                    }}
                    className="rsa-cta-gradient px-5 py-2 text-xs font-semibold text-[#FAF8F3]"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="rounded-full border border-[#A6A290]/30 px-5 py-2 text-xs text-[#C2BEB0] hover:border-[#5C9688] hover:text-[#F2EFE9]"
                  >
                    Back to Sign In
                  </button>
                </div>
              </div>
            ) : (
              adminFallback
            )
          ) : (
            <AdminShell
              data={adminData}
              apiFetch={apiFetch}
              onReload={handleAdminReload}
              onSignOut={handleSignOut}
              onViewPublicSite={() => navigateTo('public')}
            />
          )}
        </React.Suspense>
      </MotionConfig>
    );
  }

  if (publicError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#111111] via-[#181715] to-[#1D1C19] p-6 text-center text-sm text-[#E8704D]">
        {publicError}
      </div>
    );
  }

  if (!publicData) {
    return (
      <FullScreenLoader
        message="RSA Digital Studio লোড হচ্ছে..."
        submessage="ক্রিয়েটিভ ওয়েবসাইট চালু হচ্ছে"
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <PublicSite
        settings={publicData.settings}
        services={publicData.services}
        portfolio={publicData.portfolio}
        team={publicData.team}
        testimonials={publicData.testimonials}
        onNavigateAdmin={() => navigateTo('admin')}
        onRefreshPublic={loadPublicSite}
      />
    </MotionConfig>
  );
}
