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
 * Hardware-accelerated 3D perspective card with spring physics and specular pointer glare.
 */
export function Tilt3DCard({
  children,
  className = '',
  glareColor = 'rgba(168, 85, 247, 0.16)',
  maxTilt = 9,
  onClick,
  delay = 0,
}: Tilt3DCardProps) {
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);

  const springCfg = { stiffness: 230, damping: 24, mass: 0.7 };
  const smoothX = useSpring(pointerX, springCfg);
  const smoothY = useSpring(pointerY, springCfg);

  const rotateX = useTransform(smoothY, [0, 1], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [0, 1], [-maxTilt, maxTilt]);
  const glarePosX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const glarePosY = useTransform(smoothY, [0, 1], ['0%', '100%']);
  const glareBackground = useMotionTemplate`radial-gradient(320px circle at ${glarePosX} ${glarePosY}, ${glareColor}, transparent 72%)`;

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    pointerX.set(x);
    pointerY.set(y);
  }

  function handleMouseLeave() {
    pointerX.set(0.5);
    pointerY.set(0.5);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, rotateX: 8 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.55, delay, ease: PREMIUM_EASE }}
      style={{ perspective: 1100 }}
      className="h-full"
    >
      <motion.div
        ref={cardRef}
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        whileHover={{ y: -6, scale: 1.012 }}
        whileTap={onClick ? { scale: 0.985 } : undefined}
        transition={{ duration: 0.25, ease: PREMIUM_EASE }}
        className={`relative h-full will-change-transform ${className}`}
      >
        <motion.div
          aria-hidden="true"
          style={{ background: glareBackground }}
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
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
 * Magnetic CTA button with subtle 3D pointer pull and animated light sweep shimmer.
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
  const offsetX = useMotionValue(0);
  const offsetY = useMotionValue(0);
  const springX = useSpring(offsetX, { stiffness: 260, damping: 20 });
  const springY = useSpring(offsetY, { stiffness: 260, damping: 20 });

  function handleMove(e: React.MouseEvent<HTMLButtonElement>) {
    if (disabled) return;
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    offsetX.set(Math.max(-6, Math.min(6, dx * 0.12)));
    offsetY.set(Math.max(-4, Math.min(4, dy * 0.16)));
  }

  function handleLeave() {
    offsetX.set(0);
    offsetY.set(0);
  }

  return (
    <motion.button
      ref={btnRef}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ x: springX, y: springY }}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.2, ease: PREMIUM_EASE }}
      className={`group relative overflow-hidden ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 transition-all duration-700 group-hover:left-[125%] group-hover:opacity-100"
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
  gradient = 'from-[#A855F7] via-[#7C3AED] to-[#3B0764]',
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
