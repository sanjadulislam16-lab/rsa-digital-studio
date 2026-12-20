import React from 'react';

type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  xs: 'h-3.5 w-3.5 border-[2px]',
  sm: 'h-4 w-4 border-[2px]',
  md: 'h-6 w-6 border-[2.5px]',
  lg: 'h-10 w-10 border-[3px]',
};

/**
 * Crisp spinning ring loader for buttons, inline actions, and async cards.
 */
export function Spinner({
  size = 'sm',
  className = '',
  label,
}: {
  size?: SpinnerSize;
  className?: string;
  label?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span
        aria-hidden="true"
        className={`inline-block shrink-0 animate-spin rounded-full border-white/20 border-t-[#E84388] border-r-[#F5A623] ${SIZE_CLASSES[size]}`}
      />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

/**
 * Full-screen dual-ring spinner styled with the matte obsidian, magenta-pink & amber palette.
 */
export function FullScreenLoader({
  message = 'Loading RSA Digital Studio...',
  submessage = 'Please wait a moment',
}: {
  message?: string;
  submessage?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#141414] p-6 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-1/4 h-80 w-80 rounded-full bg-[#E84388]/18 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 bottom-1/4 h-72 w-72 rounded-full bg-[#F5A623]/15 blur-[120px]"
      />

      <div className="relative flex flex-col items-center gap-5 rounded-3xl border border-white/10 bg-[#1B1B1D]/85 px-10 py-8 shadow-[0_24px_60px_-15px_rgba(232,67,136,0.28)] backdrop-blur-2xl">
        {/* Dual counter-rotating orbital spinner */}
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full border-[3px] border-white/10 border-t-[#E84388] border-r-[#F5A623] shadow-[0_0_24px_rgba(232,67,136,0.42)]"
          />
          <span
            aria-hidden="true"
            style={{ animationDirection: 'reverse', animationDuration: '1.15s' }}
            className="absolute inset-2.5 animate-spin rounded-full border-[2.5px] border-white/10 border-b-[#F16A4C] border-l-white/70"
          />
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-full bg-gradient-to-br from-[#E84388] to-[#F5A623] shadow-[0_0_16px_rgba(245,166,35,0.75)]"
          />
        </div>

        <div>
          <p className="font-display text-sm font-semibold tracking-wide text-white">{message}</p>
          <p className="mt-1 text-xs text-[#8E8E93]">{submessage}</p>
        </div>
      </div>
    </div>
  );
}
