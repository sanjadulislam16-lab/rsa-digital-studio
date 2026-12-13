import React from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../../types/studio';

interface AdminAuthViewProps {
  setupRequired: boolean;
  ephemeralWarning?: boolean;
  storageDiagnostic?: {
    reason: 'connected' | 'placeholder_password' | 'invalid_format' | 'supabase_rest_only' | 'missing_env';
    envVarName: string | null;
  } | null;
  statusError?: string;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onBackToSite: () => void;
}

function getInitialAdminEmail(): string {
  try {
    return window.localStorage.getItem('rsa_last_admin_email') || 'sanjadulislam16@gmail.com';
  } catch {
    return 'sanjadulislam16@gmail.com';
  }
}

export function AdminAuthView({
  setupRequired,
  ephemeralWarning = false,
  storageDiagnostic = null,
  statusError = '',
  onAuthenticated,
  onBackToSite,
}: AdminAuthViewProps) {
  const [name, setName] = React.useState('RSA Studio Owner');
  const [email, setEmail] = React.useState<string>(() => getInitialAdminEmail());
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/setup-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not claim admin workspace.');
      } else {
        try {
          window.localStorage.setItem('rsa_last_admin_email', email.trim().toLowerCase());
        } catch {
          // ignore
        }
        onAuthenticated(data.token, data.user);
      }
    } catch {
      setError('Network error during workspace setup.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid email or password.');
      } else {
        try {
          window.localStorage.setItem('rsa_last_admin_email', email.trim().toLowerCase());
        } catch {
          // ignore
        }
        onAuthenticated(data.token, data.user);
      }
    } catch {
      setError('Network error during sign in.');
    } finally {
      setLoading(false);
    }
  }

  const ephemeralMessage = React.useMemo(() => {
    if (!ephemeralWarning) return '';
    const envName = storageDiagnostic?.envVarName;
    if (storageDiagnostic?.reason === 'placeholder_password') {
      return `Vercel এ ${envName || 'SUPABASE_DB_URL'}-এ আসল পাসওয়ার্ডের বদলে [YOUR-PASSWORD] রয়েছে—আসল Supabase ডাটাবেজ পাসওয়ার্ড বসিয়ে Redeploy করুন।`;
    }
    if (storageDiagnostic?.reason === 'invalid_format') {
      return `Vercel এ ${envName || 'SUPABASE_DB_URL'}-এর ফরম্যাট সঠিক নয় (postgresql:// দিয়ে শুরু হতে হবে)। সঠিক Connection String দিয়ে Redeploy করুন।`;
    }
    if (storageDiagnostic?.reason === 'supabase_rest_only') {
      return `Vercel এ শুধু ${envName} পাওয়া গেছে—ডাটাবেজ টেবিল ও স্থায়ী সেভের জন্য SUPABASE_DB_URL (Supabase Connect -> Pooler URI) যোগ করে Redeploy করুন।`;
    }
    return 'Vercel এ এখনো SUPABASE_DB_URL বা PostgreSQL কানেকশন সেট করা হয়নি। Vercel Project Settings → Environment Variables এ SUPABASE_DB_URL যোগ করে Redeploy করুন, তাহলে ডাটা স্থায়ীভাবে সেভ থাকবে।';
  }, [ephemeralWarning, storageDiagnostic]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0E071B] px-6 py-12 text-white">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBackToSite}
          className="mb-6 inline-flex items-center gap-2 text-sm text-[#BEB4D6] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Public Website</span>
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#190D30] p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#A855F7]/40 bg-[#A855F7]/15 text-[#A855F7]">
              {setupRequired ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold text-white">
                {setupRequired ? 'Claim Super Admin Workspace' : 'RSA Studio Admin Sign In'}
              </h1>
              <p className="text-xs text-[#BEB4D6]">
                {setupRequired
                  ? 'First-run setup: create your encrypted Super Admin credentials'
                  : 'Private business, financial & CMS portal'}
              </p>
            </div>
          </div>

          {ephemeralWarning && (
            <div className="mt-5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200">
              <p>{ephemeralMessage}</p>
              <details className="mt-2 text-[11px] text-amber-100/90">
                <summary className="cursor-pointer font-medium text-amber-100 hover:underline">
                  কীভাবে SUPABASE_DB_URL সেট করবেন (৩ ধাপ)
                </summary>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                  <li>Supabase Dashboard → উপরে Connect → Session Pooler সিলেক্ট করে URI কপি করুন।</li>
                  <li>URI-এর [YOUR-PASSWORD] অংশে আপনার আসল Supabase Database Password বসান।</li>
                  <li>Vercel Project Settings → Environment Variables-এ SUPABASE_DB_URL নামে সেভ করে Redeploy করুন।</li>
                </ol>
              </details>
            </div>
          )}

          {(error || statusError) && (
            <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error || statusError}
            </div>
          )}

          {setupRequired ? (
            <form onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="setup-name" className="mb-1.5 block text-xs font-medium text-[#BEB4D6]">
                  Administrator Name
                </label>
                <input
                  id="setup-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="setup-email" className="mb-1.5 block text-xs font-medium text-[#BEB4D6]">
                  Super Admin Email
                </label>
                <input
                  id="setup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="setup-pass" className="mb-1.5 block text-xs font-medium text-[#BEB4D6]">
                  Create Password (min 8 chars)
                </label>
                <input
                  id="setup-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter a strong password"
                  className="w-full rounded-lg border border-white/10 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="setup-confirm" className="mb-1.5 block text-xs font-medium text-[#BEB4D6]">
                  Confirm Password
                </label>
                <input
                  id="setup-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-lg border border-white/10 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#A855F7] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#9333EA] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                <span>{loading ? 'Securing Workspace...' : 'Claim Admin Workspace'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#BEB4D6]">
                  Staff Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-[#BEB4D6]">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#A855F7] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#9333EA] disabled:opacity-60"
              >
                <span>{loading ? 'Signing In...' : 'Sign In to Dashboard'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
