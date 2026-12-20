import React from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import heroLogoDarkImg from '../../assets/images/hero_rsa_logo_3d_dark_1797785555901.jpg';
import heroLogoLightImg from '../../assets/images/hero_rsa_logo_3d_light_1797785554166.jpg';
import marketingDarkImg from '../../assets/images/service_dark_digital_marketing_1797784966815.jpg';
import graphicsDarkImg from '../../assets/images/service_dark_graphics_design_1797784971169.jpg';
import videoDarkImg from '../../assets/images/service_dark_video_editing_1797784971131.jpg';
import fullstackDarkImg from '../../assets/images/service_dark_fullstack_dev_1797784968883.jpg';
import { PREMIUM_EASE } from './Motion3DPrimitives';
import { useTheme } from '../../lib/theme';

export const SERVICE_3D_ARTWORKS = {
  marketing: marketingDarkImg,
  graphics: graphicsDarkImg,
  video: videoDarkImg,
  fullstack: fullstackDarkImg,
} as const;

export function RsaBrandEmblem({ className = 'h-9 w-9' }: { className?: string }) {
  const uid = React.useId().replace(/:/g, '');
  const gradPrimary = `rsa-pri-${uid}`;
  const gradAccent = `rsa-acc-${uid}`;
  const { theme } = useTheme();

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradPrimary} x1="20" y1="16" x2="100" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={theme === 'light' ? '#111113' : '#FFFFFF'} />
          <stop offset="55%" stopColor="#E84388" />
          <stop offset="100%" stopColor="#D61F69" />
        </linearGradient>
        <linearGradient id={gradAccent} x1="48" y1="26" x2="76" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E84388" />
          <stop offset="55%" stopColor="#F16A4C" />
          <stop offset="100%" stopColor="#F5A623" />
        </linearGradient>
      </defs>

      {/* Left code bracket < */}
      <path
        d="M38 38L23 52L38 66"
        stroke={`url(#${gradPrimary})`}
        strokeWidth="5.4"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />

      {/* Right code bracket > */}
      <path
        d="M82 38L97 52L82 66"
        stroke={`url(#${gradPrimary})`}
        strokeWidth="5.4"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />

      {/* Top horizontal cap bar */}
      <path
        d="M40 19H79L76 26H68"
        stroke={`url(#${gradPrimary})`}
        strokeWidth="5.2"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />

      {/* Inner amber-coral horizontal accent bar */}
      <path
        d="M58 29H75"
        stroke={`url(#${gradAccent})`}
        strokeWidth="4.4"
        strokeLinecap="butt"
      />

      {/* Main R stem + diagonal arm + symmetrical fountain pen nib body */}
      <path
        d="M46 28V57L38.5 70.5L57 103H63L81.5 70.5L73.5 56V45L46 28Z"
        stroke={`url(#${gradPrimary})`}
        strokeWidth="5"
        strokeLinejoin="miter"
        fill={theme === 'light' ? '#FFFFFF' : '#141414'}
        fillOpacity="0.65"
      />

      {/* Inner pink-to-amber open play / triangle wedge */}
      <path
        d="M53.5 39V57.5L70.5 48.5"
        stroke={`url(#${gradAccent})`}
        strokeWidth="4.6"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />

      {/* Fountain pen nib center slit and breather circle */}
      <line
        x1="60"
        y1="102"
        x2="60"
        y2="74"
        stroke={`url(#${gradPrimary})`}
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <circle cx="60" cy="71" r="4.5" fill="#F5A623" />
    </svg>
  );
}

export function RsaBrandLogo({
  logoText = 'RSA',
  subtitle = 'DIGITAL STUDIO',
  customLogoUrl,
}: {
  logoText?: string;
  subtitle?: string;
  customLogoUrl?: string;
}) {
  const [imgFailed, setImgFailed] = React.useState(false);

  return (
    <motion.span
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.2, ease: PREMIUM_EASE }}
      className="group inline-flex select-none items-center gap-2.5"
    >
      {customLogoUrl && !imgFailed ? (
        <img
          src={customLogoUrl}
          alt={logoText}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none h-9 w-9 rounded-xl object-contain drop-shadow-[0_4px_14px_rgba(232,67,136,0.38)] transition-transform duration-300 group-hover:rotate-[-4deg]"
        />
      ) : (
        <span className="pointer-events-none transition-transform duration-300 group-hover:rotate-[-5deg] group-hover:scale-105">
          <RsaBrandEmblem className="h-9 w-9 shrink-0 drop-shadow-[0_4px_12px_rgba(232,67,136,0.35)]" />
        </span>
      )}
      <span className="flex flex-col leading-none">
        <span className="font-display text-lg font-extrabold tracking-[0.06em] text-white">
          {logoText || 'RSA'}
        </span>
        <span className="mt-0.5 text-[9.5px] font-semibold tracking-[0.22em] text-[#A1A1AA]">
          {subtitle}
        </span>
      </span>
    </motion.span>
  );
}

export function LogoHoldAdminTrigger({
  onUnlockAdmin,
  onNormalClick,
  holdDurationMs = 5000,
  href,
  className = '',
  children,
}: {
  onUnlockAdmin: () => void;
  onNormalClick?: () => void;
  holdDurationMs?: number;
  href?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [holdProgress, setHoldProgress] = React.useState(0);
  const [showIndicator, setShowIndicator] = React.useState(false);
  const rafRef = React.useRef<number | null>(null);
  const unlockedRef = React.useRef(false);
  const holdingRef = React.useRef(false);

  const stopHold = React.useCallback(() => {
    holdingRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHoldProgress(0);
    setShowIndicator(false);
  }, []);

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  function startHold(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopHold();
    unlockedRef.current = false;
    holdingRef.current = true;
    const startedAt = performance.now();

    const tick = (now: number) => {
      if (!holdingRef.current) return;
      const elapsed = now - startedAt;
      const progress = Math.min(1, elapsed / holdDurationMs);
      if (elapsed >= 350) {
        setShowIndicator(true);
        setHoldProgress(progress);
      }
      if (elapsed >= holdDurationMs) {
        unlockedRef.current = true;
        stopHold();
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(40);
          }
        } catch {
          // ignore vibrate restrictions
        }
        onUnlockAdmin();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }

  function handleClick(e: React.MouseEvent<HTMLElement>) {
    e.preventDefault();
    if (unlockedRef.current) {
      unlockedRef.current = false;
      return;
    }
    onNormalClick?.();
  }

  const uid = React.useId().replace(/:/g, '');
  const ringGradId = `hold-ring-${uid}`;
  const ringCircumference = 2 * Math.PI * 20;
  const ringOffset = ringCircumference * (1 - holdProgress);

  const commonProps = {
    onPointerDown: startHold,
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onDragStart: (e: React.DragEvent<HTMLElement>) => e.preventDefault(),
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => e.preventDefault(),
    onClick: handleClick,
    draggable: false,
    style: { WebkitTouchCallout: 'none', WebkitUserSelect: 'none' } as React.CSSProperties,
    className: `relative inline-flex select-none items-center touch-none ${className}`,
  };

  const ringOverlay = showIndicator ? (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className="pointer-events-none absolute -left-1.5 top-1/2 h-12 w-12 -translate-y-1/2 -rotate-90 drop-shadow-[0_0_12px_rgba(232,67,136,0.75)]"
    >
      <defs>
        <linearGradient id={ringGradId} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E84388" />
          <stop offset="100%" stopColor="#F5A623" />
        </linearGradient>
      </defs>
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="2.5"
      />
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        stroke={`url(#${ringGradId})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray={ringCircumference}
        strokeDashoffset={ringOffset}
      />
    </svg>
  ) : null;

  if (href) {
    return (
      <a href={href} {...commonProps}>
        {ringOverlay}
        {children}
      </a>
    );
  }

  return (
    <div role="button" tabIndex={0} {...commonProps}>
      {ringOverlay}
      {children}
    </div>
  );
}

/**
 * Interactive 3D centerpiece featuring the official sculpted RSA Digital Studio logo
 * with theme-aware Dark Mode (obsidian titanium) and Light Mode (frosted pearl glass) renders.
 */
export function HeroGlassStageVisual({
  customHeroUrl,
}: {
  customHeroUrl?: string;
}) {
  const { theme } = useTheme();
  const [failed, setFailed] = React.useState(false);
  const [touchDragging, setTouchDragging] = React.useState(false);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const resetTimerRef = React.useRef<number | null>(null);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);

  const smoothX = useSpring(mx, { stiffness: 170, damping: 22 });
  const smoothY = useSpring(my, { stiffness: 170, damping: 22 });

  const rotateY = useTransform(smoothX, [0, 1], [-14, 14]);
  const rotateX = useTransform(smoothY, [0, 1], [12, -12]);

  React.useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  function updateCoords(clientX: number, clientY: number) {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    mx.set(Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)));
    my.set(Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)));
  }

  function scheduleTouchReset() {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      mx.set(0.5);
      my.set(0.5);
      setTouchDragging(false);
    }, 340);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    updateCoords(e.clientX, e.clientY);
    if (e.pointerType !== 'mouse') {
      setTouchDragging(true);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' || touchDragging) {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      updateCoords(e.clientX, e.clientY);
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') {
      scheduleTouchReset();
    }
  }

  function handlePointerLeave(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse') {
      mx.set(0.5);
      my.set(0.5);
    }
  }

  // Always show our sculpted 3D RSA Digital Studio logo instead of legacy hero photos
  const isLegacyHero =
    !customHeroUrl ||
    customHeroUrl.trim() === '' ||
    customHeroUrl.includes('hero_digital_services_1796813524383') ||
    customHeroUrl.includes('hero_retro_glass_stage_1797252170339') ||
    customHeroUrl.includes('hero_web3_mosaic_sculpture_1797784970411');

  const logoSrc = theme === 'light' ? heroLogoLightImg : heroLogoDarkImg;
  const srcToRender = isLegacyHero ? logoSrc : customHeroUrl;

  return (
    <div
      ref={stageRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={scheduleTouchReset}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: 1200, touchAction: 'pan-y' }}
      className={`relative flex w-full items-center justify-center ${
        theme === 'light' ? 'mix-blend-multiply' : 'mix-blend-lighten'
      }`}
    >
      {/* Soft ambient tint only in Light Mode; keep Dark Mode pure velvety matte obsidian with zero muddy halo */}
      {theme === 'light' && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-6 top-1/3 h-48 w-48 rounded-full bg-[#E84388]/10 blur-[84px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 bottom-1/4 h-48 w-48 rounded-full bg-[#F5A623]/10 blur-[84px]"
          />
        </>
      )}

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        whileTap={{ scale: 0.975 }}
        transition={{ duration: 0.7, ease: PREMIUM_EASE }}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        className="relative w-full max-w-[380px] sm:max-w-[440px] will-change-transform"
      >
        <motion.div
          animate={{ y: [-7, 7, -7] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          {!failed ? (
            <img
              src={srcToRender}
              alt="RSA Digital Studio 3D Logo"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              style={{
                WebkitMaskImage:
                  theme === 'light'
                    ? 'radial-gradient(ellipse 56% 64% at 50% 50%, #000 44%, rgba(0,0,0,0.45) 66%, transparent 86%)'
                    : 'radial-gradient(ellipse 50% 58% at 50% 50%, #000 46%, rgba(0,0,0,0.35) 68%, transparent 88%)',
                maskImage:
                  theme === 'light'
                    ? 'radial-gradient(ellipse 56% 64% at 50% 50%, #000 44%, rgba(0,0,0,0.45) 66%, transparent 86%)'
                    : 'radial-gradient(ellipse 50% 58% at 50% 50%, #000 46%, rgba(0,0,0,0.35) 68%, transparent 88%)',
              }}
              className={`aspect-square w-full scale-[1.1] object-contain transition-opacity duration-300 ${
                theme === 'light'
                  ? 'brightness-[1.07] contrast-[1.09] saturate-[1.14]'
                  : 'brightness-[1.0] contrast-[1.08] saturate-[1.08]'
              }`}
            />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center rounded-full border border-white/10 bg-[#1B1B1D]/80">
              <RsaBrandEmblem className="h-36 w-36 drop-shadow-[0_0_28px_rgba(232,67,136,0.45)]" />
            </div>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
