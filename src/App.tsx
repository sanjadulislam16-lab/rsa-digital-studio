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

export default function App() {
  const [route, setRoute] = React.useState<'public' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'public'
  );
  const [publicData, setPublicData] = React.useState<PublicSiteData | null>(null);
  const [publicError, setPublicError] = React.useState('');

  // In-memory auth session token (never persisted to localStorage)
  const [authToken, setAuthToken] = React.useState<string | null>(null);
  const [setupRequired, setSetupRequired] = React.useState<boolean>(false);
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
        setAuthToken(null);
        setAdminData(null);
      }
      return res;
    },
    [authToken]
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
        if (!res.ok) {
          setAuthToken(null);
          setAdminData(null);
          return;
        }
        const payload = (await res.json()) as AdminBootstrapPayload;
        setAdminData(payload);
      } finally {
        setAdminLoading(false);
      }
    },
    [authToken]
  );

  React.useEffect(() => {
    if (route === 'admin' && !authToken) {
      fetch('/api/auth/status')
        .then((r) => r.json())
        .then((d) => setSetupRequired(Boolean(d.setupRequired)))
        .catch(() => {});
    }
  }, [route, authToken]);

  async function handleAuthenticated(token: string, _user: AuthUser) {
    setAuthToken(token);
    setSetupRequired(false);
    await loadAdminBootstrap(token);
  }

  async function handleAdminReload() {
    await Promise.all([loadAdminBootstrap(), loadPublicSite()]);
  }

  function handleSignOut() {
    setAuthToken(null);
    setAdminData(null);
  }

  if (route === 'admin') {
    const adminFallback = (
      <div className="flex min-h-screen items-center justify-center bg-[#0E071B] text-sm text-[#C4B5FD]">
        RSA Digital Studio ওয়ার্কস্পেস লোড হচ্ছে...
      </div>
    );
    return (
      <MotionConfig reducedMotion="user">
        <React.Suspense fallback={adminFallback}>
          {!authToken ? (
            <AdminAuthView
              setupRequired={setupRequired}
              onAuthenticated={handleAuthenticated}
              onBackToSite={() => navigateTo('public')}
            />
          ) : adminLoading || !adminData ? (
            adminFallback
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
      <div className="flex min-h-screen items-center justify-center bg-[#0E071B] p-6 text-center text-sm text-red-300">
        {publicError}
      </div>
    );
  }

  if (!publicData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E071B] text-sm text-[#C4B5FD]">
        RSA Digital Studio লোড হচ্ছে...
      </div>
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
