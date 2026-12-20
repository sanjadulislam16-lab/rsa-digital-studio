import React from 'react';
import { motion, AnimatePresence, useScroll, useSpring } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Layers,
  Pause,
  Play,
  Rocket,
  Sparkles,
} from 'lucide-react';
import type { WebsiteSettings } from '../../types/studio';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-[#E84388] via-[#F16A4C] to-[#F5A623]"
    />
  );
}

interface InteractiveAboutShowcaseProps {
  settings: WebsiteSettings;
}

type AboutPillarKey = 'mission' | 'vision' | 'values' | 'philosophy';

export function InteractiveAboutShowcase({ settings }: InteractiveAboutShowcaseProps) {
  const [activePillar, setActivePillar] = React.useState<AboutPillarKey>('mission');

  const pillars: Array<{
    key: AboutPillarKey;
    label: string;
    heading: string;
    body?: string;
    list?: string[];
  }> = [
    {
      key: 'mission',
      label: 'Our Mission',
      heading: 'Purpose-driven design & measurable growth',
      body:
        settings.aboutMission ||
        'We combine brand storytelling, motion craft, and full-stack software engineering to help ambitious businesses scale online.',
    },
    {
      key: 'vision',
      label: 'Our Vision',
      heading: 'Where bold creativity meets scalable technology',
      body:
        settings.aboutVision ||
        'To build digital flagship experiences that turn first impressions into lasting customer trust and revenue.',
    },
    {
      key: 'values',
      label: 'Core Values',
      heading: 'The principles guiding every studio sprint',
      list:
        settings.aboutValues && settings.aboutValues.length > 0
          ? settings.aboutValues
          : [
              'Crafted Visual Clarity',
              'Transparent Collaboration',
              'Data-Backed Execution',
              'Reliable Full-Stack Speed',
            ],
    },
    {
      key: 'philosophy',
      label: 'Philosophy',
      heading: 'Design, Strategy & Technology in one unified studio',
      body:
        settings.aboutPhilosophy ||
        'Every brand deserves a cohesive digital presence—from the first campaign hook to the production codebase.',
    },
  ];

  const currentPillar = pillars.find((p) => p.key === activePillar) || pillars[0];

  return (
    <div className="mt-7 border-t border-white/10 pt-6">
      <div
        role="tablist"
        aria-label="RSA Digital Studio pillars"
        className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#1B1B1D] p-1.5"
      >
        {pillars.map((pillar) => {
          const isActive = pillar.key === activePillar;
          return (
            <motion.button
              key={pillar.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              whileTap={{ scale: 0.96 }}
              onClick={() => setActivePillar(pillar.key)}
              className={`relative shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                isActive ? 'text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="aboutPillarTab"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#E84388] via-[#F16A4C] to-[#F5A623] shadow-sm"
                />
              )}
              <span className="relative z-10">{pillar.label}</span>
            </motion.button>
          );
        })}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
        className="mt-5 min-h-[152px] rounded-2xl border border-white/10 bg-[#1B1B1D]/85 p-6 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] transition-colors hover:border-white/20"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPillar.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          >
            <p className="text-xs font-semibold tracking-wide text-[#F472B6]">{currentPillar.label}</p>
            <h3 className="mt-1 font-display text-lg font-bold text-white">
              {currentPillar.heading}
            </h3>

            {currentPillar.body && (
              <p className="mt-2.5 text-sm leading-relaxed text-[#A1A1AA]">
                {currentPillar.body}
              </p>
            )}

            {currentPillar.list && (
              <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {currentPillar.list.map((val, idx) => (
                  <motion.li
                    key={val}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#141414] px-3.5 py-2.5 text-sm font-medium text-[#F5F5F5]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F5A623]" />
                    <span>{val}</span>
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

interface ProcessDetailStep {
  step: string;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  clientInputs: string[];
  studioOutputs: string[];
  rolesInvolved: string;
}

const INTERACTIVE_PROCESS_STEPS: ProcessDetailStep[] = [
  {
    step: '01',
    title: 'Discovery & Strategy',
    subtitle: 'Business goals, audience research & scope alignment',
    description:
      'Before writing a single line of code or designing visual assets, we align on your target market, brand positioning, and conversion objectives.',
    icon: Compass,
    clientInputs: ['Brand goals & target audience', 'Product overview & inspiration links'],
    studioOutputs: ['Creative & technical roadmap', 'Channel strategy & timeline milestones'],
    rolesInvolved: 'Brand Strategist · Solution Lead',
  },
  {
    step: '02',
    title: 'Creative Direction',
    subtitle: 'UI/UX wireframes, visual system & storyboards',
    description:
      'We translate your strategy into crisp interface architecture, visual identity concepts, video scripts, and campaign funnels.',
    icon: Layers,
    clientInputs: ['Brand assets & copy direction', 'Milestone review & concept feedback'],
    studioOutputs: ['Interactive prototypes & style guides', 'Storyboards & system architecture'],
    rolesInvolved: 'Creative Director · UI/UX Designer',
  },
  {
    step: '03',
    title: 'Production & Build',
    subtitle: 'Design, motion production & full-stack engineering',
    description:
      'Our specialists craft high-converting campaign visuals, cinema-grade video edits, and fast, scalable full-stack web applications.',
    icon: Sparkles,
    clientInputs: ['Staging preview feedback', 'Content sign-off for launch'],
    studioOutputs: ['Production-ready web app & API', 'Edited reels, brand kits & ad creatives'],
    rolesInvolved: 'Motion Editor · Full-Stack Engineer · Marketer',
  },
  {
    step: '04',
    title: 'Launch & Growth',
    subtitle: 'QA verification, deployment & continuous scaling',
    description:
      'We ship with thorough quality assurance, analytics tracking, and ongoing optimization to turn traffic into measurable brand impact.',
    icon: Rocket,
    clientInputs: ['Final launch approval & team handoff'],
    studioOutputs: ['Live production deployment', 'Performance insights & growth support'],
    rolesInvolved: 'QA Lead · Growth Partner',
  },
];

export function InteractiveProcessPipeline() {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = React.useState(false);

  React.useEffect(() => {
    if (!isAutoPlaying) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % INTERACTIVE_PROCESS_STEPS.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [isAutoPlaying]);

  const current = INTERACTIVE_PROCESS_STEPS[activeIdx];
  const StepIcon = current.icon;
  const progressRatio = (activeIdx + 1) / INTERACTIVE_PROCESS_STEPS.length;

  return (
    <div className="mt-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveIdx(
                (prev) => (prev - 1 + INTERACTIVE_PROCESS_STEPS.length) % INTERACTIVE_PROCESS_STEPS.length
              )
            }
            aria-label="Previous step"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition-colors hover:border-[#E84388]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setActiveIdx((prev) => (prev + 1) % INTERACTIVE_PROCESS_STEPS.length)
            }
            aria-label="Next step"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition-colors hover:border-[#E84388]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsAutoPlaying((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#D4D4D8] transition-colors hover:border-[#F5A623] hover:text-white"
          >
            {isAutoPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 text-[#F472B6]" />
                <span>Pause Tour</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[#F472B6]" />
                <span>Auto Play</span>
              </>
            )}
          </button>
        </div>

        <p className="font-mono text-xs text-[#A1A1AA] tabular-nums">
          Step {current.step} / 04
        </p>
      </div>

      <div className="relative mt-6">
        <div
          aria-hidden="true"
          className="mb-4 hidden h-[2px] w-full overflow-hidden rounded-full bg-white/10 lg:block"
        >
          <motion.div
            className="h-full origin-left bg-gradient-to-r from-[#E84388] via-[#F16A4C] to-[#F5A623]"
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          />
        </div>

        <div
          role="tablist"
          aria-label="Four-step studio workflow"
          style={{ perspective: 1000 }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {INTERACTIVE_PROCESS_STEPS.map((item, idx) => {
            const isActive = idx === activeIdx;
            const CardIcon = item.icon;
            return (
              <motion.button
                key={item.step}
                type="button"
                role="tab"
                aria-selected={isActive}
                initial={{ opacity: 0, y: 18, rotateX: 8 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                whileHover={{ y: -5, rotateX: 3, scale: 1.015 }}
                whileTap={{ scale: 0.96, y: -2, rotateX: 4 }}
                transition={{ duration: 0.26, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
                onClick={() => {
                  setActiveIdx(idx);
                  setIsAutoPlaying(false);
                }}
                className={`relative flex flex-col items-start rounded-2xl border p-5 text-left transition-colors will-change-transform ${
                  isActive
                    ? 'border-[#E84388]/65 bg-white/[0.07] shadow-[0_16px_36px_-12px_rgba(232,67,136,0.34)]'
                    : 'border-white/10 bg-[#1B1B1D]/70 hover:border-white/25 hover:bg-white/[0.05]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="processActiveBar"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-x-5 top-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#E84388] to-[#F5A623]"
                  />
                )}
                <div className="flex w-full items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-[#F472B6] tabular-nums">
                    {item.step}.
                  </span>
                  <motion.span
                    animate={isActive ? { rotate: [0, -8, 8, 0], scale: [1, 1.12, 1] } : {}}
                    transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
                  >
                    <CardIcon
                      className={`h-4 w-4 transition-colors ${
                        isActive ? 'text-[#F5A623]' : 'text-[#8E8E93]'
                      }`}
                    />
                  </motion.span>
                </div>
                <h3 className="mt-3 font-display text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#8E8E93]">{item.subtitle}</p>
              </motion.button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className="mt-6 grid grid-cols-1 gap-6 rounded-2xl border border-white/10 bg-[#1B1B1D]/85 p-6 backdrop-blur-md lg:grid-cols-12 lg:p-8"
        >
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E84388]/40 bg-[#141414] text-[#F472B6]">
                  <StepIcon className="h-5 w-5" />
                </div>
                <div>
                  <span className="font-mono text-xs font-medium text-[#F472B6]">
                    Phase {current.step}
                  </span>
                  <h3 className="font-display text-xl font-semibold text-white">
                    {current.title}
                  </h3>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#A1A1AA]">{current.description}</p>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4">
              <p className="text-xs font-medium text-[#F5A623]">Dedicated Specialists</p>
              <p className="mt-1 text-xs text-[#F5F5F5]">{current.rolesInvolved}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-xl border border-white/10 bg-[#141414]/90 p-5">
              <p className="text-xs font-medium text-[#A1A1AA]">Client Collaboration</p>
              <ul className="mt-3 space-y-2.5">
                {current.clientInputs.map((item, i) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.24, delay: i * 0.06, ease: EASE_OUT_EXPO }}
                    className="flex items-start gap-2 text-sm text-[#E4E4E7]"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E84388]" />
                    <span>{item}</span>
                  </motion.li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#F5A623]/30 bg-[#141414]/90 p-5">
              <p className="text-xs font-medium text-[#F5A623]">Studio Deliverables</p>
              <ul className="mt-3 space-y-2.5">
                {current.studioOutputs.map((item, i) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.24, delay: 0.08 + i * 0.06, ease: EASE_OUT_EXPO }}
                    className="flex items-start gap-2 text-sm text-white"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F472B6]" />
                    <span>{item}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
