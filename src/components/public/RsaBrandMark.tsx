import React from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import hero3dStageImg from '../../assets/images/hero_retro_glass_stage_1797252170339.jpg';
import marketing3dImg from '../../assets/images/service_3d_digital_marketing_1797242241055.jpg';
import graphics3dImg from '../../assets/images/service_3d_graphics_design_1797242241504.jpg';
import video3dImg from '../../assets/images/service_3d_video_editing_1797242241197.jpg';
import fullstack3dImg from '../../assets/images/service_3d_fullstack_dev_1797242242568.jpg';
import { Floating3DSphere, PREMIUM_EASE } from './Motion3DPrimitives';

export const SERVICE_3D_ARTWORKS = {
  marketing: marketing3dImg,
  graphics: graphics3dImg,
  video: video3dImg,
  fullstack: fullstack3dImg,
} as const;

export function RsaBrandEmblem({ className = 'h-10 w-10' }: { className?: string }) {
  const uid = React.useId().replace(/:/g, '');
  const gradPrimary = `rsa-pri-${uid}`;
  const gradAccent = `rsa-acc-${uid}`;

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
          <stop offset="0%" stopColor="#7DB3A6" />
          <stop offset="52%" stopColor="#5C9688" />
          <stop offset="100%" stopColor="#3B6B5F" />
        </linearGradient>
        <linearGradient id={gradAccent} x1="48" y1="26" x2="76" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E8704D" />
          <stop offset="60%" stopColor="#D6522C" />
          <stop offset="100%" stopColor="#A83B1D" />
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

      {/* Inner terracotta horizontal accent bar */}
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
        fill="#111111"
        fillOpacity="0.55"
      />

      {/* Inner terracotta open play / triangle wedge */}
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
      <circle cx="60" cy="71" r="4.5" fill="#D6522C" />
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
      whileHover={{ scale: 1.05, rotateX: 6, rotateY: -6 }}
      whileTap={{ scale: 0.96, rotateX: -4, rotateY: 6 }}
      transition={{ duration: 0.22, ease: PREMIUM_EASE }}
      style={{ perspective: 700, transformStyle: 'preserve-3d' }}
      className="group inline-flex select-none items-center gap-3"
    >
      {customLogoUrl && !imgFailed ? (
        <img
          src={customLogoUrl}
          alt={logoText}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{ transform: 'translateZ(12px)' }}
          className="pointer-events-none h-10 w-10 rounded-xl object-contain drop-shadow-[0_6px_16px_rgba(92,150,136,0.45)] transition-transform duration-300 group-hover:rotate-[-4deg]"
        />
      ) : (
        <span
          style={{ transform: 'translateZ(14px)' }}
          className="pointer-events-none transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-110"
        >
          <RsaBrandEmblem className="h-10 w-10 shrink-0 [filter:drop-shadow(0_2px_0_rgba(40,71,63,0.9))_drop-shadow(0_6px_14px_rgba(92,150,136,0.42))]" />
        </span>
      )}
      <span style={{ transform: 'translateZ(10px)' }} className="flex flex-col leading-none">
        <span className="font-display text-xl font-extrabold tracking-[0.08em] text-[#F2EFE9] [text-shadow:0_1px_0_#5C9688,0_2px_0_#3B6B5F,0_3px_0_#111111,0_6px_14px_rgba(214,82,44,0.35)]">
          {logoText || 'RSA'}
        </span>
        <span className="mt-0.5 text-[10.5px] font-bold tracking-[0.24em] text-[#A6A290] [text-shadow:0_1px_0_rgba(17,17,17,0.95),0_2px_8px_rgba(92,150,136,0.35)]">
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
      className="pointer-events-none absolute -left-1 top-1/2 h-12 w-12 -translate-y-1/2 -rotate-90 drop-shadow-[0_0_10px_rgba(214,82,44,0.75)]"
    >
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        stroke="rgba(242,239,233,0.18)"
        strokeWidth="2.5"
      />
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        stroke="#D6522C"
        strokeWidth="2.75"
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

export function HeroGlassStageVisual({
  customHeroUrl,
}: {
  customHeroUrl?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const [touchDragging, setTouchDragging] = React.useState(false);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const resetTimerRef = React.useRef<number | null>(null);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);

  const smoothX = useSpring(mx, { stiffness: 160, damping: 22 });
  const smoothY = useSpring(my, { stiffness: 160, damping: 22 });

  const rotateY = useTransform(smoothX, [0, 1], [-11, 11]);
  const rotateX = useTransform(smoothY, [0, 1], [9, -9]);
  const floatOffsetX = useTransform(smoothX, [0, 1], [-12, 12]);
  const floatOffsetY = useTransform(smoothY, [0, 1], [-10, 10]);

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

  const srcToRender =
    customHeroUrl &&
    customHeroUrl.trim() !== '' &&
    !customHeroUrl.includes('hero_digital_services_1796813524383')
      ? customHeroUrl
      : hero3dStageImg;

  return (
    <div
      ref={stageRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={scheduleTouchReset}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: 1300, touchAction: 'pan-y' }}
      className="relative flex w-full items-center justify-center py-4"
    >
      {/* Animated retro sage teal & terracotta glow orbs behind the 3D scene */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.12, 1], opacity: [0.3, 0.45, 0.3] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -left-8 top-4 h-60 w-60 rounded-full bg-[#5C9688]/35 blur-[78px]"
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1.05, 0.95, 1.05], opacity: [0.24, 0.38, 0.24] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -right-4 bottom-6 h-56 w-56 rounded-full bg-[#D6522C]/30 blur-[78px]"
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.14, 1], opacity: [0.22, 0.35, 0.22] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute bottom-0 left-1/3 h-44 w-48 rounded-full bg-[#A6A290]/25 blur-[70px]"
      />

      {/* Floating 3D retro spheres (Sage Teal & Burnt Terracotta) - visible on both mobile and desktop */}
      <Floating3DSphere
        className="absolute left-1 top-6 z-20 h-7 w-7 sm:-left-2 sm:top-8 sm:h-10 sm:w-10"
        gradient="from-[#8BC4B6] via-[#5C9688] to-[#28473F]"
        duration={6}
        amplitude={10}
      />
      <Floating3DSphere
        className="absolute bottom-6 right-1 z-20 h-8 w-8 sm:bottom-10 sm:right-2 sm:h-12 sm:w-12"
        gradient="from-[#F29679] via-[#D6522C] to-[#6E230E]"
        delay={1.2}
        duration={7.5}
        amplitude={13}
      />

      {/* Interactive 3D tilting stage container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.75, ease: PREMIUM_EASE }}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        className="relative w-full max-w-[600px] will-change-transform"
      >
        {/* Slowly orbiting outer 3D dashed ring halo */}
        <motion.div
          aria-hidden="true"
          animate={{ rotate: 360 }}
          transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
          style={{ transform: 'translateZ(-24px)' }}
          className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-[#5C9688]/35"
        />

        {/* Levitating main 3D glassmorphic render */}
        <motion.div
          animate={{ y: [-7, 7, -7] }}
          transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transform: 'translateZ(20px)' }}
        >
          {!failed ? (
            <div
              className="relative overflow-hidden rounded-3xl"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 89% 85% at 50% 50%, #000 66%, rgba(0,0,0,0.45) 85%, transparent 100%)',
                maskImage:
                  'radial-gradient(ellipse 89% 85% at 50% 50%, #000 66%, rgba(0,0,0,0.45) 85%, transparent 100%)',
              }}
            >
              <img
                src={srcToRender}
                alt="RSA Digital Studio 3D Glassmorphic Showcase"
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                className="aspect-[4/3] w-full object-cover mix-blend-lighten drop-shadow-[0_28px_68px_rgba(92,150,136,0.35)]"
              />
            </div>
          ) : (
            <div className="relative flex aspect-[4/3] w-full max-w-[560px] items-center justify-center">
              <div className="relative flex h-64 w-80 items-center justify-center rounded-3xl border border-[#A6A290]/30 bg-[#1B1A17]/80 shadow-[0_25px_70px_-15px_rgba(92,150,136,0.45)] backdrop-blur-xl">
                <div className="absolute left-4 top-4 flex gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D6522C]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#A6A290]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#5C9688]" />
                </div>
                <RsaBrandEmblem className="h-32 w-32 drop-shadow-[0_0_24px_rgba(92,150,136,0.45)]" />
              </div>
              <div
                aria-hidden="true"
                className="absolute bottom-4 h-7 w-72 rounded-full border border-[#5C9688]/45 bg-gradient-to-r from-[#5C9688]/45 via-[#A6A290]/30 to-[#D6522C]/45 shadow-[0_0_35px_rgba(92,150,136,0.35)]"
              />
            </div>
          )}
        </motion.div>

        {/* Floating glassmorphic RSA authentic emblem tile in 3D foreground depth */}
        <motion.div
          style={{
            x: floatOffsetX,
            y: floatOffsetY,
            transform: 'translateZ(56px)',
          }}
          animate={{ rotate: [-2, 2, -2] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute bottom-3 left-1 flex items-center gap-2 rounded-2xl border border-[#A6A290]/30 bg-[#181715]/88 px-3 py-2 shadow-[0_18px_40px_-10px_rgba(17,17,17,0.75)] backdrop-blur-xl sm:bottom-12 sm:-left-2 sm:gap-2.5 sm:px-3.5 sm:py-2.5"
        >
          <RsaBrandEmblem className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
          <div className="leading-tight">
            <p className="font-display text-[11px] font-bold tracking-wide text-[#F2EFE9] sm:text-xs">RSA Studio</p>
            <p className="text-[9px] font-medium text-[#7DB3A6] sm:text-[10px]">Design · Code · Motion</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
