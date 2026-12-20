import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../../types/studio';
import { RsaBrandLogo } from '../public/RsaBrandMark';
import {
  Floating3DSphere,
  MagneticShimmerButton,
  PREMIUM_EASE,
} from '../public/Motion3DPrimitives';
import { Spinner } from '../common/LoadingSpinner';
import { ThemeToggleButton } from '../../lib/theme';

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
      return `Your ${envName || 'SUPABASE_DB_URL'} still contains [YOUR-PASSWORD]. Replace it with your actual Supabase database password and redeploy.`;
    }
    if (storageDiagnostic?.reason === 'invalid_format') {
      return `Your ${envName || 'SUPABASE_DB_URL'} format is invalid (it must start with postgresql://). Update the connection string and redeploy.`;
    }
    if (storageDiagnostic?.reason === 'supabase_rest_only') {
      return `Only ${envName} was detected. Add SUPABASE_DB_URL (Supabase Connect → Session Pooler URI) for persistent database tables and redeploy.`;
    }
    return 'No SUPABASE_DB_URL or PostgreSQL connection is configured yet. Add SUPABASE_DB_URL in your Environment Variables and redeploy for permanent storage.';
  }, [ephemeralWarning, storageDiagnostic]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#141414] via-[#1B1B1D] to-[#1B1B1D] px-6 py-12 text-[#F5F5F5]">
      {/* Ambient Retro Glow Orbs & 3D Floating Spheres */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-8 h-96 w-96 rounded-full bg-[#E84388]/22 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 bottom-6 h-96 w-96 rounded-full bg-[#F5A623]/20 blur-[130px]"
      />
      <Floating3DSphere
        className="absolute left-[12%] top-[20%] hidden h-14 w-14 opacity-80 lg:block"
        gradient="from-[#F472B6] via-[#E84388] to-[#7A1B45]"
        duration={7}
        amplitude={12}
      />
      <Floating3DSphere
        className="absolute bottom-[18%] right-[14%] hidden h-16 w-16 opacity-80 lg:block"
        gradient="from-[#F16A4C] via-[#F5A623] to-[#8C4B0C]"
        delay={1.2}
        duration={8}
        amplitude={14}
      />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: PREMIUM_EASE }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="mb-6 flex items-center justify-between gap-3">
          <RsaBrandLogo logoText="RSA" subtitle="ADMIN PORTAL" />
          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-2 rounded-full border border-[#A1A1AA]/25 bg-[#F5F5F5]/[0.04] px-3.5 py-2 text-xs font-medium text-[#D4D4D8] transition-all hover:border-[#E84388]/60 hover:bg-[#F5F5F5]/10 hover:text-[#FFFFFF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Public Site</span>
            </button>
          </div>
        </div>

        {/* Retro Chamfered Gradient Frame */}
        <div className="rounded-3xl bg-gradient-to-br from-[#E84388]/40 via-[#A1A1AA]/30 to-[#F5A623]/40 p-[1px] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.65)]">
          <div className="rounded-[23px] bg-[#1B1B1D]/95 p-8 backdrop-blur-2xl">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#E84388]/40 bg-gradient-to-br from-[#E84388]/25 to-[#F5A623]/15 text-[#F472B6] shadow-[0_0_24px_rgba(232,67,136,0.22)]">
                {setupRequired ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-[#FFFFFF]">
                  {setupRequired ? (
                    <>
                      Claim <span className="rsa-gradient-text">Super Admin</span>
                    </>
                  ) : (
                    <>
                      Admin <span className="rsa-gradient-text">Sign In</span>
                    </>
                  )}
                </h1>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  {setupRequired
                    ? 'First-run setup: create your encrypted Super Admin credentials'
                    : 'Business, finance & content control studio'}
                </p>
              </div>
            </div>

            {ephemeralWarning && (
              <div className="mt-5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200">
                <p>{ephemeralMessage}</p>
                <details className="mt-2 text-[11px] text-amber-100/90">
                  <summary className="cursor-pointer font-medium text-amber-100 hover:underline">
                    How to configure SUPABASE_DB_URL (3 steps)
                  </summary>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                    <li>Open Supabase Dashboard → Connect → choose Session Pooler and copy the URI.</li>
                    <li>Replace [YOUR-PASSWORD] in the URI with your actual Supabase Database Password.</li>
                    <li>Save it under Environment Variables as SUPABASE_DB_URL and redeploy.</li>
                  </ol>
                </details>
              </div>
            )}

            {(error || statusError) && (
              <div className="mt-5 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error || statusError}
              </div>
            )}

            {setupRequired ? (
              <form onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="setup-name" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Administrator Name
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-[#A1A1AA]/25 bg-[#141414]/90 px-3.5 py-2.5 text-sm text-[#F5F5F5] transition-colors focus:border-[#E84388] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-email" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Super Admin Email
                  </label>
                  <input
                    id="setup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#A1A1AA]/25 bg-[#141414]/90 px-3.5 py-2.5 text-sm text-[#F5F5F5] transition-colors focus:border-[#E84388] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-pass" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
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
                    className="w-full rounded-xl border border-[#A1A1AA]/25 bg-[#141414]/90 px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder:text-[#A1A1AA]/55 transition-colors focus:border-[#E84388] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-confirm" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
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
                    className="w-full rounded-xl border border-[#A1A1AA]/25 bg-[#141414]/90 px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder:text-[#A1A1AA]/55 transition-colors focus:border-[#E84388] focus:outline-none"
                  />
                </div>
                <MagneticShimmerButton
                  type="submit"
                  disabled={loading}
                  className="rsa-cta-gradient inline-flex w-full items-center justify-center px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {loading ? (
                    <Spinner size="xs" label="Securing Workspace..." />
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      <span>Claim Admin Workspace</span>
                    </>
                  )}
                </MagneticShimmerButton>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Staff Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#A1A1AA]/25 bg-[#141414]/90 px-3.5 py-2.5 text-sm text-[#F5F5F5] transition-colors focus:border-[#E84388] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#A1A1AA]/25 bg-[#141414]/90 px-3.5 py-2.5 text-sm text-[#F5F5F5] transition-colors focus:border-[#E84388] focus:outline-none"
                  />
                </div>
                <MagneticShimmerButton
                  type="submit"
                  disabled={loading}
                  className="rsa-cta-gradient inline-flex w-full items-center justify-center px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {loading ? <Spinner size="xs" label="Signing In..." /> : <span>Sign In to Dashboard</span>}
                </MagneticShimmerButton>
              </form>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
