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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0A071A] via-[#120A2A] to-[#09122C] px-6 py-12 text-white">
      {/* Ambient Cosmic Glow Orbs & 3D Floating Spheres */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-8 h-96 w-96 rounded-full bg-[#7C3AED]/25 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 bottom-6 h-96 w-96 rounded-full bg-[#06B6D4]/20 blur-[130px]"
      />
      <Floating3DSphere
        className="absolute left-[12%] top-[20%] hidden h-14 w-14 opacity-80 lg:block"
        gradient="from-[#67E8F9] via-[#06B6D4] to-[#0E7490]"
        duration={7}
        amplitude={12}
      />
      <Floating3DSphere
        className="absolute bottom-[18%] right-[14%] hidden h-16 w-16 opacity-80 lg:block"
        gradient="from-[#F9A8D4] via-[#EC4899] to-[#831843]"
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
        <div className="mb-6 flex items-center justify-between gap-4">
          <RsaBrandLogo logoText="RSA" subtitle="ADMIN PORTAL" />
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-all hover:border-[#22D3EE]/50 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Public Site</span>
          </button>
        </div>

        {/* Glowing Cosmic Gradient Frame */}
        <div className="rounded-3xl bg-gradient-to-br from-[#22D3EE]/35 via-[#A855F7]/30 to-[#EC4899]/35 p-[1px] shadow-[0_32px_90px_-24px_rgba(124,58,237,0.55)]">
          <div className="rounded-[23px] bg-[#120A2A]/90 p-8 backdrop-blur-2xl">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#22D3EE]/35 bg-gradient-to-br from-[#A855F7]/25 to-[#22D3EE]/15 text-[#22D3EE] shadow-[0_0_24px_rgba(34,211,238,0.25)]">
                {setupRequired ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-white">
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
                <p className="mt-0.5 text-xs text-[#B8B2D1]">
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
              <div className="mt-5 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error || statusError}
              </div>
            )}

            {setupRequired ? (
              <form onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="setup-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Administrator Name
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0A071A]/85 px-3.5 py-2.5 text-sm text-white transition-colors focus:border-[#22D3EE] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-email" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Super Admin Email
                  </label>
                  <input
                    id="setup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0A071A]/85 px-3.5 py-2.5 text-sm text-white transition-colors focus:border-[#22D3EE] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-pass" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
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
                    className="w-full rounded-xl border border-white/15 bg-[#0A071A]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 transition-colors focus:border-[#22D3EE] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="setup-confirm" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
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
                    className="w-full rounded-xl border border-white/15 bg-[#0A071A]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 transition-colors focus:border-[#22D3EE] focus:outline-none"
                  />
                </div>
                <MagneticShimmerButton
                  type="submit"
                  disabled={loading}
                  className="rsa-cta-gradient inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_32px_-8px_rgba(168,85,247,0.55)] disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>{loading ? 'Securing Workspace...' : 'Claim Admin Workspace'}</span>
                </MagneticShimmerButton>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Staff Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0A071A]/85 px-3.5 py-2.5 text-sm text-white transition-colors focus:border-[#22D3EE] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0A071A]/85 px-3.5 py-2.5 text-sm text-white transition-colors focus:border-[#22D3EE] focus:outline-none"
                  />
                </div>
                <MagneticShimmerButton
                  type="submit"
                  disabled={loading}
                  className="rsa-cta-gradient inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_32px_-8px_rgba(168,85,247,0.55)] disabled:opacity-60"
                >
                  <span>{loading ? 'Signing In...' : 'Sign In to Dashboard'}</span>
                </MagneticShimmerButton>
              </form>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
