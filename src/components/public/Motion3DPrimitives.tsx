import React from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';

export const PREMIUM_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  glareColor?: string;
  maxTilt?: number;
  onClick?: () => void;
  delay?: number;
}

/**
 * Hardware-accelerated 3D perspective card with spring physics and specular glare
 * supporting both desktop mouse hover and mobile touch/pointer gestures.
 */
export function Tilt3DCard({
  children,
  className = '',
  glareColor = 'rgba(232, 67, 136, 0.16)',
  maxTilt = 9,
  onClick,
  delay = 0,
}: Tilt3DCardProps) {
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const resetTimerRef = React.useRef<number | null>(null);
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const touchScrollingRef = React.useRef(false);
  const [isPointerActive, setIsPointerActive] = React.useState(false);

  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);

  const springCfg = { stiffness: 230, damping: 24, mass: 0.65 };
  const smoothX = useSpring(pointerX, springCfg);
  const smoothY = useSpring(pointerY, springCfg);

  const rotateX = useTransform(smoothY, [0, 1], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [0, 1], [-maxTilt, maxTilt]);
  const glarePosX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const glarePosY = useTransform(smoothY, [0, 1], ['0%', '100%']);
  const glareBackground = useMotionTemplate`radial-gradient(320px circle at ${glarePosX} ${glarePosY}, ${glareColor}, transparent 72%)`;

  React.useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  function clearResetTimer() {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }

  function resetTiltImmediately() {
    clearResetTimer();
    pointerX.set(0.5);
    pointerY.set(0.5);
    setIsPointerActive(false);
  }

  function updateFromClientCoords(clientX: number, clientY: number) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    pointerX.set(x);
    pointerY.set(y);
  }

  function scheduleTouchReset() {
    clearResetTimer();
    resetTimerRef.current = window.setTimeout(() => {
      pointerX.set(0.5);
      pointerY.set(0.5);
      setIsPointerActive(false);
    }, 260);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    clearResetTimer();
    touchScrollingRef.current = false;
    if (e.pointerType === 'mouse') {
      touchStartRef.current = null;
      updateFromClientCoords(e.clientX, e.clientY);
      setIsPointerActive(true);
      return;
    }
    // Wait briefly / track delta on touch so vertical page scrolling never shakes cards
    touchStartRef.current = { x: e.clientX, y: e.clientY };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse') {
      clearResetTimer();
      updateFromClientCoords(e.clientX, e.clientY);
      if (!isPointerActive) setIsPointerActive(true);
      return;
    }

    if (touchScrollingRef.current || !touchStartRef.current) return;
    const dx = Math.abs(e.clientX - touchStartRef.current.x);
    const dy = Math.abs(e.clientY - touchStartRef.current.y);
    if (dy > 6 || (dy > dx && dy > 4)) {
      touchScrollingRef.current = true;
      touchStartRef.current = null;
      resetTiltImmediately();
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') {
      const wasScrolling = touchScrollingRef.current;
      touchStartRef.current = null;
      touchScrollingRef.current = false;
      if (!wasScrolling) {
        updateFromClientCoords(e.clientX, e.clientY);
        setIsPointerActive(true);
        scheduleTouchReset();
      } else {
        resetTiltImmediately();
      }
    }
  }

  function handlePointerCancel() {
    touchStartRef.current = null;
    touchScrollingRef.current = false;
    resetTiltImmediately();
  }

  function handlePointerLeave(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse') {
      resetTiltImmediately();
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 26, scale: 0.96, rotateX: 9 }}
      whileInView={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.55, delay, ease: PREMIUM_EASE }}
      style={{ perspective: 1100 }}
      className="h-full"
    >
      <motion.div
        ref={cardRef}
        onClick={onClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
          backfaceVisibility: 'hidden',
          touchAction: 'pan-y',
        }}
        whileHover={{ y: -6, scale: 1.012 }}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.25, ease: PREMIUM_EASE }}
        className={`relative h-full will-change-transform ${className}`}
      >
        <motion.div
          aria-hidden="true"
          style={{ background: glareBackground }}
          className={`pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-300 ${
            isPointerActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        />
        {children}
      </motion.div>
    </motion.div>
  );
}

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * Magnetic CTA button with subtle 3D pointer pull and animated light sweep shimmer
 * for both desktop mouse and mobile touch interactions.
 */
export function MagneticShimmerButton({
  children,
  className = '',
  onClick,
  type = 'button',
  disabled = false,
  ariaLabel,
}: MagneticButtonProps) {
  const btnRef = React.useRef<HTMLButtonElement | null>(null);
  const shimmerTimerRef = React.useRef<number | null>(null);
  const [touchShimmer, setTouchShimmer] = React.useState(false);

  const offsetX = useMotionValue(0);
  const offsetY = useMotionValue(0);
  const springX = useSpring(offsetX, { stiffness: 260, damping: 20 });
  const springY = useSpring(offsetY, { stiffness: 260, damping: 20 });

  React.useEffect(() => {
    return () => {
      if (shimmerTimerRef.current !== null) {
        window.clearTimeout(shimmerTimerRef.current);
      }
    };
  }, []);

  function updateMagnet(clientX: number, clientY: number) {
    if (disabled) return;
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    offsetX.set(Math.max(-6, Math.min(6, dx * 0.12)));
    offsetY.set(Math.max(-4, Math.min(4, dy * 0.16)));
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (shimmerTimerRef.current !== null) {
      window.clearTimeout(shimmerTimerRef.current);
    }
    updateMagnet(e.clientX, e.clientY);
    if (e.pointerType !== 'mouse') {
      setTouchShimmer(true);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.pointerType === 'mouse') {
      updateMagnet(e.clientX, e.clientY);
    }
  }

  function handlePointerEnd(e: React.PointerEvent<HTMLButtonElement>) {
    offsetX.set(0);
    offsetY.set(0);
    if (e.pointerType !== 'mouse') {
      shimmerTimerRef.current = window.setTimeout(() => {
        setTouchShimmer(false);
      }, 480);
    }
  }

  return (
    <motion.button
      ref={btnRef}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={() => {
        offsetX.set(0);
        offsetY.set(0);
      }}
      style={{ x: springX, y: springY, touchAction: 'manipulation' }}
      whileHover={{ scale: 1.03, y: -2 }}
      whileTap={{ scale: 0.965, y: 3 }}
      transition={{ duration: 0.18, ease: PREMIUM_EASE }}
      className={`group relative overflow-hidden ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent transition-all duration-700 ${
          touchShimmer
            ? 'left-[125%] opacity-100'
            : '-left-1/2 opacity-0 group-hover:left-[125%] group-hover:opacity-100'
        }`}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </motion.button>
  );
}

/**
 * 3D floating cosmic sphere decoration with subtle continuous levitation.
 */
export function Floating3DSphere({
  className = '',
  gradient = 'from-[#F472B6] via-[#E84388] to-[#7A1B45]',
  delay = 0,
  duration = 7,
  amplitude = 14,
}: {
  className?: string;
  gradient?: string;
  delay?: number;
  duration?: number;
  amplitude?: number;
}) {
  return (
    <motion.div
      aria-hidden="true"
      animate={{
        y: [-amplitude, amplitude, -amplitude],
        rotate: [0, 8, 0],
        scale: [1, 1.04, 1],
      }}
      transition={{
        duration,
        delay,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      className={`pointer-events-none rounded-full bg-gradient-to-br ${gradient} shadow-[inset_-8px_-10px_24px_rgba(0,0,0,0.45),inset_6px_6px_18px_rgba(255,255,255,0.4)] ${className}`}
    />
  );
}
