import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

export const TYPO_EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Masked slide-up reveal for single display lines.
 * Attaches IntersectionObserver (`whileInView`) to the OUTER unshifted box so
 * the animation always fires reliably even inside `overflow-hidden` clip masks.
 */
export function KineticLine({
  children,
  delay = 0,
  immediate = false,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  immediate?: boolean;
  className?: string;
}) {
  const triggerProps = immediate
    ? { initial: 'hidden', animate: 'visible' }
    : {
        initial: 'hidden',
        whileInView: 'visible',
        viewport: { once: true, amount: 0.01 },
      };

  return (
    <motion.span
      {...triggerProps}
      className={`inline-block overflow-hidden align-bottom pb-[0.1em] -mb-[0.1em] ${className}`}
    >
      <motion.span
        variants={{
          hidden: { y: '108%', opacity: 0, rotateX: -22 },
          visible: {
            y: '0%',
            opacity: 1,
            rotateX: 0,
            transition: { duration: 0.64, delay, ease: TYPO_EASE },
          },
        }}
        style={{ transformOrigin: 'center bottom', display: 'inline-block' }}
      >
        {children}
      </motion.span>
    </motion.span>
  );
}

/**
 * Splits a headline string into words and reveals them sequentially with a
 * kinetic masked upward stagger and gentle blur-to-sharp landing.
 * Uses parent-driven variants so `overflow-hidden` clips never block IntersectionObserver.
 */
export function KineticWords({
  text,
  accentWord,
  accentClassName = 'font-editorial italic font-normal rsa-gradient-text pr-[0.09em]',
  delay = 0,
  stagger = 0.048,
  immediate = false,
  className = '',
}: {
  text: string;
  accentWord?: string;
  accentClassName?: string;
  delay?: number;
  stagger?: number;
  immediate?: boolean;
  className?: string;
}) {
  const words = React.useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const normalizedAccent = accentWord?.trim().toLowerCase().replace(/[.,!?]+$/, '');

  const triggerProps = immediate
    ? { initial: 'hidden', animate: 'visible' }
    : {
        initial: 'hidden',
        whileInView: 'visible',
        viewport: { once: true, amount: 0.01 },
      };

  return (
    <motion.span
      {...triggerProps}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: delay,
            staggerChildren: stagger,
          },
        },
      }}
      className={`inline-block ${className}`}
    >
      {words.map((word, idx) => {
        const cleanWord = word.toLowerCase().replace(/[.,!?]+$/, '');
        const isAccent = Boolean(normalizedAccent && cleanWord === normalizedAccent);

        return (
          <React.Fragment key={`${word}-${idx}`}>
            <span className="inline-block overflow-hidden align-bottom pb-[0.12em] -mb-[0.12em]">
              <motion.span
                variants={{
                  hidden: { y: '112%', opacity: 0, filter: 'blur(4px)' },
                  visible: {
                    y: '0%',
                    opacity: 1,
                    filter: 'blur(0px)',
                    transition: { duration: 0.58, ease: TYPO_EASE },
                  },
                }}
                className={`inline-block will-change-transform ${isAccent ? accentClassName : ''}`}
              >
                {word}
              </motion.span>
            </span>
            {idx < words.length - 1 ? ' ' : ''}
          </React.Fragment>
        );
      })}
    </motion.span>
  );
}

/**
 * Character-by-character 3D spring reveal for hero centerpiece words.
 * Each letter flips cleanly up into place and responds playfully to hover/tap.
 */
export function KineticChars({
  text,
  delay = 0.22,
  stagger = 0.042,
  charClassName = '',
  className = '',
}: {
  text: string;
  delay?: number;
  stagger?: number;
  charClassName?: string;
  className?: string;
}) {
  const chars = React.useMemo(() => Array.from(text), [text]);

  return (
    <span className={`inline-flex items-baseline justify-center ${className}`} aria-label={text}>
      {chars.map((char, idx) => (
        <span
          key={`${char}-${idx}`}
          aria-hidden="true"
          className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em]"
          style={{ perspective: 700 }}
        >
          <motion.span
            initial={{ y: '118%', opacity: 0, rotateX: -72, scale: 0.88 }}
            animate={{ y: '0%', opacity: 1, rotateX: 0, scale: 1 }}
            whileHover={{ y: -7, scale: 1.08, rotateZ: idx % 2 === 0 ? -3 : 3 }}
            transition={{
              y: { duration: 0.66, delay: delay + idx * stagger, ease: TYPO_EASE },
              opacity: { duration: 0.45, delay: delay + idx * stagger, ease: TYPO_EASE },
              rotateX: { duration: 0.72, delay: delay + idx * stagger, ease: TYPO_EASE },
              scale: { type: 'spring', stiffness: 420, damping: 20 },
              rotateZ: { type: 'spring', stiffness: 420, damping: 20 },
            }}
            style={{ transformOrigin: 'center bottom', display: 'inline-block' }}
            className={`will-change-transform ${charClassName}`}
          >
            {char === ' ' ? '\u00A0' : char}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/**
 * Editorial uppercase eyebrow label paired with an animated expanding gradient hairline.
 */
export function KineticEyebrow({
  children,
  accentColor = '#F472B6',
  centered = false,
  className = '',
}: {
  children: React.ReactNode;
  accentColor?: string;
  centered?: boolean;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.45, ease: TYPO_EASE }}
      className={`inline-flex items-center gap-3 ${centered ? 'justify-center' : ''} ${className}`}
    >
      <motion.span
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{ duration: 0.55, delay: 0.08, ease: TYPO_EASE }}
        style={{ backgroundColor: accentColor, transformOrigin: 'left center' }}
        className="h-[1.5px] w-7 rounded-full"
      />
      <span
        className="font-mono text-[11px] font-medium uppercase tracking-[0.22em]"
        style={{ color: accentColor }}
      >
        {children}
      </span>
    </motion.div>
  );
}

/**
 * Smooth vertical-roll cycling typographic phrase with blinking accent cursor.
 */
export function TypewriterAccent({
  words,
  intervalMs = 2600,
  className = '',
}: {
  words: string[];
  intervalMs?: number;
  className?: string;
}) {
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    if (words.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [words, intervalMs]);

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="inline-block overflow-hidden align-middle">
        <AnimatePresence mode="wait">
          <motion.span
            key={words[index]}
            initial={{ y: '100%', opacity: 0, filter: 'blur(3px)' }}
            animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
            exit={{ y: '-100%', opacity: 0, filter: 'blur(3px)' }}
            transition={{ duration: 0.42, ease: TYPO_EASE }}
            className="inline-block font-editorial italic text-[1.18em] leading-none tracking-normal rsa-gradient-text"
          >
            {words[index]}
          </motion.span>
        </AnimatePresence>
      </span>
      <span
        aria-hidden="true"
        className="rsa-caret inline-block h-[0.95em] w-[2px] rounded-full bg-[#F472B6]"
      />
    </span>
  );
}

/**
 * Fast kinetic count-up for hero numeric stat highlights.
 */
export function HeroStatCounter({
  value,
  suffix = '',
  durationMs = 680,
}: {
  value: number;
  suffix?: string;
  durationMs?: number;
}) {
  const [display, setDisplay] = React.useState(0);

  React.useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setDisplay(Math.round(value * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}
