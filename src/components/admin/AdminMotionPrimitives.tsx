import React from 'react';
import { motion } from 'motion/react';

export const ADMIN_FAST_EASE = [0.16, 1, 0.3, 1] as const;

export const ADMIN_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
  mass: 0.7,
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Rapidly animates a number from 0 (or previous value on updates) to `value`
 * with a snappy ease-out-expo curve (~520ms). Preserves sign, currency prefix,
 * commas, decimals, and optional suffix.
 */
export function AdminCountUp({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  durationMs = 540,
  className = '',
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
  className?: string;
}) {
  const safeTarget = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = React.useState(() =>
    prefersReducedMotion() ? safeTarget : 0
  );
  const rafRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplay(safeTarget);
      return;
    }

    const startValue = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / Math.max(180, durationMs));
      // Ultra-snappy ease-out-expo so 0 -> target rockets up cleanly and lands softly
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const next = startValue + (safeTarget - startValue) * eased;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(safeTarget);
      }
    };

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [safeTarget, durationMs]);

  const absFormatted = Math.abs(display).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const sign = display < -0.005 ? '-' : '';

  return (
    <span className={`tabular-nums ${className}`}>
      {sign}
      {prefix}
      {absFormatted}
      {suffix}
    </span>
  );
}

/**
 * Currency count-up helper that animates rapidly from ৳0 to the live monetary amount.
 */
export function AdminMoneyCountUp({
  amount,
  currency = '৳',
  durationMs = 560,
  className = '',
}: {
  amount: number;
  currency?: string;
  durationMs?: number;
  className?: string;
}) {
  const num = Number(amount || 0);
  const hasDecimals = Math.abs(num % 1) > 0.009;
  return (
    <AdminCountUp
      value={num}
      prefix={currency}
      decimals={hasDecimals ? 2 : 0}
      durationMs={durationMs}
      className={className}
    />
  );
}

/**
 * Staggered entrance container for admin KPI grids, card lists, and columns.
 */
export function AdminStaggerGrid({
  children,
  className = '',
  stagger = 0.045,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
            delayChildren: 0.03,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AdminStaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18, scale: 0.96 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: {
            duration: 0.34,
            ease: ADMIN_FAST_EASE,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Fast animated horizontal progress bar for shares, payouts, and ratios.
 */
export function AdminAnimatedBar({
  percent,
  colorClass = 'bg-gradient-to-r from-[#E84388] via-[#F16A4C] to-[#F5A623]',
  heightClass = 'h-2',
}: {
  percent: number;
  colorClass?: string;
  heightClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/[0.08] ${heightClass}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.65, ease: ADMIN_FAST_EASE }}
        className={`h-full rounded-full ${colorClass}`}
      />
    </div>
  );
}

/**
 * Smooth spring entrance wrapper for admin panels and chart cards.
 */
export function AdminMotionPanel({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, delay, ease: ADMIN_FAST_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
