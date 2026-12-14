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
        className={`inline-block shrink-0 animate-spin rounded-full border-[#F2EFE9]/25 border-t-[#5C9688] border-r-[#D6522C] ${SIZE_CLASSES[size]}`}
      />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

/**
 * Full-screen dual-ring 3D spinner styled with the retro charcoal, sage teal, terracotta & cream palette.
 */
export function FullScreenLoader({
  message = 'RSA Digital Studio লোড হচ্ছে...',
  submessage = 'অনুগ্রহ করে অপেক্ষা করুন',
}: {
  message?: string;
  submessage?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#111111] via-[#181715] to-[#1D1C19] p-6 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-72 rounded-full bg-[#5C9688]/20 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-64 w-64 translate-x-24 translate-y-16 rounded-full bg-[#D6522C]/18 blur-[110px]"
      />

      <div className="relative flex flex-col items-center gap-5 rounded-3xl border border-[#A6A290]/25 bg-[#1B1A17]/88 px-10 py-8 shadow-[0_24px_60px_-15px_rgba(92,150,136,0.3)] backdrop-blur-2xl">
        {/* Dual counter-rotating 3D orbital spinner */}
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full border-[3px] border-[#F2EFE9]/10 border-t-[#5C9688] border-r-[#D6522C] shadow-[0_0_24px_rgba(92,150,136,0.45)]"
          />
          <span
            aria-hidden="true"
            style={{ animationDirection: 'reverse', animationDuration: '1.15s' }}
            className="absolute inset-2.5 animate-spin rounded-full border-[2.5px] border-[#F2EFE9]/10 border-b-[#A6A290] border-l-[#E8704D]"
          />
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-full bg-gradient-to-br from-[#5C9688] to-[#D6522C] shadow-[0_0_16px_rgba(214,82,44,0.8)]"
          />
        </div>

        <div>
          <p className="font-display text-sm font-semibold tracking-wide text-[#F2EFE9]">{message}</p>
          <p className="mt-1 text-xs text-[#A6A290]">{submessage}</p>
        </div>
      </div>
    </div>
  );
}
