import React from 'react';
import { motion, AnimatePresence, useScroll, useSpring } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Film,
  Layers,
  Megaphone,
  Palette,
  Pause,
  Play,
  Rocket,
  Sparkles,
} from 'lucide-react';
import type { ServiceItem, WebsiteSettings } from '../../types/studio';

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
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#8B5CF6] via-[#C084FC] to-[#386BFF]"
    />
  );
}

interface DisciplineBlueprint {
  key: string;
  matchKeyword: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  outcome: string;
  timelineLabel: string;
  workflowStages: Array<{ step: string; title: string; detail: string }>;
  deliverables: string[];
  stackSummary: string;
}

const DISCIPLINE_BLUEPRINTS: DisciplineBlueprint[] = [
  {
    key: 'marketing',
    matchKeyword: 'মার্কেটিং',
    label: 'ডিজিটাল মার্কেটিং',
    subtitle: 'ডেটা-নির্ভর প্রবৃদ্ধি ও ক্যাম্পেইন আর্কিটেকচার',
    icon: Megaphone,
    outcome: 'সঠিক অডিয়েন্স টার্গেটিং ও কন্টেন্ট ফানেলের মাধ্যমে ব্র্যান্ড ভিজিবিলিটি এবং কোয়ালিফায়েড লিড বৃদ্ধি।',
    timelineLabel: 'মাসিক ও ক্যাম্পেইন-ভিত্তিক সাইকেল',
    workflowStages: [
      {
        step: '০১',
        title: 'অডিয়েন্স ও মার্কেট অডিট',
        detail: 'কাস্টমার পারসোনা, প্রতিযোগী বিশ্লেষণ এবং কনভার্সন ফানেল ম্যাপিং।',
      },
      {
        step: '০২',
        title: 'ক্রিয়েটিভ ও অ্যাড কৌশল',
        detail: 'Meta, Google ও সোশ্যাল প্ল্যাটফর্মের জন্য হাই-রিটেনশন কন্টেন্ট ও কপি।',
      },
      {
        step: '০৩',
        title: 'অপ্টিমাইজেশন ও রিপোর্টিং',
        detail: 'রিয়েল-টাইম A/B টেস্টিং এবং পরিমাপযোগ্য ROI ট্র্যাকিং।',
      },
    ],
    deliverables: [
      'সোশ্যাল মিডিয়া কন্টেন্ট ক্যালেন্ডার',
      'টার্গেটেড পেইড ক্যাম্পেইন সেটআপ',
      'মাসিক পারফরম্যান্স ও গ্রোথ রিপোর্ট',
    ],
    stackSummary: 'Meta Ads · Google Analytics · Content Funnel · Audience Insights',
  },
  {
    key: 'graphics',
    matchKeyword: 'গ্রাফিক্স',
    label: 'গ্রাফিক্স ডিজাইন',
    subtitle: 'ভিজ্যুয়াল আইডেন্টিটি ও ব্র্যান্ড সিস্টেম',
    icon: Palette,
    outcome: 'যেকোনো ডিজিটাল বা প্রিন্ট মাধ্যমে তাৎক্ষণিক পরিচিতি ও আস্থা তৈরি করে এমন পরিচ্ছন্ন ব্র্যান্ড ডিজাইন।',
    timelineLabel: 'স্প্রিন্ট-ভিত্তিক ব্র্যান্ড ডেলিভারি',
    workflowStages: [
      {
        step: '০১',
        title: 'ব্র্যান্ড রিসার্চ ও মুডবোর্ড',
        detail: 'ভিজ্যুয়াল টোন, কালার সাইকোলজি এবং টাইপোগ্রাফি কাঠামো নির্ধারণ।',
      },
      {
        step: '০২',
        title: 'কনসেপ্ট ও আইডেন্টিটি ডিজাইন',
        detail: 'লোগো সিস্টেম, সোশ্যাল অ্যাসেট ও প্রোমোশনাল ডিজাইন লেআউট।',
      },
      {
        step: '০৩',
        title: 'ব্র্যান্ড গাইড ও প্রোডাকশন ফাইল',
        detail: 'ভেক্টর, প্রিন্ট-রেডি ও ওয়েব-অপ্টিমাইজড মাস্টার ফাইল হস্তান্তর।',
      },
    ],
    deliverables: [
      'সম্পূর্ণ লোগো ও ভিজ্যুয়াল গাইডলাইন',
      'ক্যাম্পেইন ব্যানার ও সোশ্যাল কিট',
      'সোর্স ফাইল (AI, Figma, PDF, SVG)',
    ],
    stackSummary: 'Figma · Illustrator · Photoshop · Visual Brand System',
  },
  {
    key: 'video',
    matchKeyword: 'ভিডিও',
    label: 'ভিডিও এডিটিং ও মোশন',
    subtitle: 'গতিশীল স্টোরিটেলিং ও ২ডি অ্যানিমেশন',
    icon: Film,
    outcome: 'প্রথম ৩ সেকেন্ডে দর্শকের মনোযোগ ধরে রেখে ব্র্যান্ড মেসেজ স্পষ্টভাবে উপস্থাপন করে এমন ভিডিও ও মোশন।',
    timelineLabel: 'প্রজেক্ট ও সিরিজ-ভিত্তিক প্রোডাকশন',
    workflowStages: [
      {
        step: '০১',
        title: 'স্ক্রিপ্ট, হুক ও স্টোরিবোর্ড',
        detail: 'দর্শক রিটেনশন ধরে রাখার জন্য ভিজ্যুয়াল পেসিং ও দৃশ্য বিন্যাস।',
      },
      {
        step: '০২',
        title: 'এডিটিং ও ২ডি মোশন গ্রাফিক্স',
        detail: 'কাস্টম কাইনেটিক টাইপোগ্রাফি, কালার গ্রেডিং এবং সাউন্ড ডিজাইন।',
      },
      {
        step: '০৩',
        title: 'মাল্টি-ফরম্যাট মাস্টার এক্সপোর্ট',
        detail: 'Reels, Shorts, YouTube ও ব্র্যান্ড বিজ্ঞাপনের জন্য অপ্টিমাইজড রেন্ডার।',
      },
    ],
    deliverables: [
      'হাই-রিটেনশন রিলস ও কমার্শিয়াল ভিডিও',
      'কাস্টম ২ডি মোশন ও লোগো অ্যানিমেশন',
      'মাস্টার সাউন্ড ও কালার-গ্রেডেড আউটপুট',
    ],
    stackSummary: 'After Effects · Premiere Pro · Motion Rigging · Sound Design',
  },
  {
    key: 'web',
    matchKeyword: 'ওয়েব',
    label: 'ফুল-স্ট্যাক ওয়েব ইঞ্জিনিয়ারিং',
    subtitle: 'সুরক্ষিত, দ্রুতগতির ও স্কেলেবল ওয়েব অ্যাপ্লিকেশন',
    icon: Code2,
    outcome: 'আধুনিক রিঅ্যাক্ট ইন্টারফেস, নির্ভরযোগ্য ব্যাকএন্ড API এবং কাস্টম অ্যাডমিন ড্যাশবোর্ডসহ পূর্ণাঙ্গ সফটওয়্যার।',
    timelineLabel: 'আর্কিটেকচার থেকে প্রোডাকশন রিলিজ',
    workflowStages: [
      {
        step: '০১',
        title: 'সিস্টেম আর্কিটেকচার ও UI',
        detail: 'ডাটাবেজ স্কিমা, ইউজার ফ্লো এবং রেসপনসিভ ইন্টারফেস প্রোটোটাইপ।',
      },
      {
        step: '০২',
        title: 'ফ্রন্টএন্ড ও API ইঞ্জিনিয়ারিং',
        detail: 'মডুলার কম্পোনেন্ট, সুরক্ষিত অথেনটিকেশন এবং অ্যাডমিন কন্ট্রোল প্যানেল।',
      },
      {
        step: '০৩',
        title: 'পারফরম্যান্স ও ক্লাউড ডেলিভারি',
        detail: 'SEO, স্পিড অপ্টিমাইজেশন, নিরাপত্তা অডিট এবং ডকুমেন্টেশন হস্তান্তর।',
      },
    ],
    deliverables: [
      'কাস্টম ওয়েব অ্যাপ ও বিসনেস সাইট',
      'অ্যাডমিন ড্যাশবোর্ড ও ডাটাবেজ ইন্টিগ্রেশন',
      'নিরাপদ API ও লাইভ ডেপ্লয়মেন্ট সাপোর্ট',
    ],
    stackSummary: 'React · TypeScript · Node.js · REST API · SQL Database',
  },
];

interface HeroCapabilityStageProps {
  services: ServiceItem[];
  onSelectServiceInquiry: (serviceTitle: string) => void;
}

export function HeroCapabilityStage({
  services,
  onSelectServiceInquiry,
}: HeroCapabilityStageProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [autoAdvance, setAutoAdvance] = React.useState(true);

  React.useEffect(() => {
    if (!autoAdvance) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % DISCIPLINE_BLUEPRINTS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [autoAdvance]);

  const current = DISCIPLINE_BLUEPRINTS[activeIndex];
  const matchedService = services.find((s) =>
    s.title.toLowerCase().includes(current.matchKeyword.toLowerCase())
  );
  const inquiryTarget = matchedService?.title || current.label;
  const ActiveIcon = current.icon;

  return (
    <div
      className="mt-12 overflow-hidden rounded-2xl border border-[#A855F7]/25 bg-[#130926]/90"
      onMouseEnter={() => setAutoAdvance(false)}
      onFocusCapture={() => setAutoAdvance(false)}
    >
      {/* Top interactive discipline selector bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 bg-[#190D30]/80 px-5 py-4 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-medium text-[#C084FC]">
            ইন্টারঅ্যাক্টিভ স্টুডিও আর্কিটেকচার
          </p>
          <p className="mt-0.5 text-sm text-[#BEB4D6]">
            যেকোনো বিভাগ নির্বাচন করে আমাদের কাজের ধাপ ও ডেলিভারেবলস দেখুন
          </p>
        </div>

        <div
          role="tablist"
          aria-label="স্টুডিওর চারটি প্রধান বিভাগ"
          className="flex flex-wrap gap-1.5"
        >
          {DISCIPLINE_BLUEPRINTS.map((item, idx) => {
            const isActive = idx === activeIndex;
            const ItemIcon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveIndex(idx);
                  setAutoAdvance(false);
                }}
                className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  isActive ? 'text-white' : 'text-[#BEB4D6] hover:bg-white/5 hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="heroDisciplineHighlight"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#A855F7]"
                  />
                )}
                <ItemIcon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated blueprint detail stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.key}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className="grid grid-cols-1 gap-8 p-6 lg:grid-cols-12 lg:p-8"
        >
          {/* Left column: Outcome & Deliverables */}
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#A855F7]/30 bg-[#190D30] text-[#C084FC]">
                  <ActiveIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    {current.label}
                  </h2>
                  <p className="text-xs text-[#C084FC]">{current.subtitle}</p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#BEB4D6]">{current.outcome}</p>

              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-xs font-medium text-white/90">প্রধান ডেলিভারেবলস</p>
                <ul className="mt-2.5 space-y-2">
                  {current.deliverables.map((deliv, i) => (
                    <motion.li
                      key={deliv}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: i * 0.06, ease: EASE_OUT_EXPO }}
                      className="flex items-center gap-2 text-sm text-[#BEB4D6]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
                      <span>{deliv}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <span className="text-xs text-[#BEB4D6]">{current.timelineLabel}</span>
              <button
                type="button"
                onClick={() => onSelectServiceInquiry(inquiryTarget)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#A855F7]/20 px-3.5 py-2 text-xs font-medium text-[#C084FC] transition-colors hover:bg-[#A855F7] hover:text-white"
              >
                <span>এই সেবায় ইনকোয়ারি</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right column: Animated 3-Step Execution Pipeline */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0E071B]/80 p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
              <span className="text-xs font-medium text-white/90">
                কাজের বাস্তবায়ন প্রবাহ
              </span>
              <span className="text-[11px] text-[#BEB4D6]">{current.stackSummary}</span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {current.workflowStages.map((stage, idx) => (
                <motion.div
                  key={stage.step}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.32,
                    delay: 0.08 + idx * 0.09,
                    ease: EASE_OUT_EXPO,
                  }}
                  whileHover={{ y: -3 }}
                  className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#190D30]/80 p-4 transition-colors hover:border-[#A855F7]/60"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#C084FC] tabular-nums">
                        {stage.step}
                      </span>
                      {idx < current.workflowStages.length - 1 && (
                        <ArrowRight className="hidden h-3.5 w-3.5 text-[#A855F7]/70 sm:block" />
                      )}
                    </div>
                    <h3 className="mt-2.5 font-display text-sm font-semibold text-white">
                      {stage.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#BEB4D6]">
                      {stage.detail}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>

            <p className="mt-4 text-xs text-[#BEB4D6]/90">
              কাস্টম সলিউশন — প্রতিটি প্রজেক্টের বাজেট ও সময়সীমা ক্লায়েন্টের লক্ষ্য অনুযায়ী আলাদাভাবে নির্ধারিত হয়।
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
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
      label: 'আমাদের মিশন',
      heading: 'উদ্দেশ্যমূলক ডিজাইন ও পরিমাপযোগ্য ফলাফল',
      body: settings.aboutMission,
    },
    {
      key: 'vision',
      label: 'আমাদের ভিশন',
      heading: 'আধুনিক প্রযুক্তি ও ক্রিয়েটিভিটির দীর্ঘমেয়াদী সমন্বয়',
      body: settings.aboutVision,
    },
    {
      key: 'values',
      label: 'মূল্যবোধ',
      heading: 'যে নীতিগুলোর ওপর আমাদের প্রতিটি কাজ দাঁড়িয়ে আছে',
      list: settings.aboutValues,
    },
    {
      key: 'philosophy',
      label: 'কাজের দর্শন',
      heading: 'স্বচ্ছতা, শৃঙ্খলা এবং একসাথে বেড়ে ওঠার মানসিকতা',
      body: settings.aboutPhilosophy,
    },
  ];

  const currentPillar = pillars.find((p) => p.key === activePillar) || pillars[0];

  return (
    <div className="mt-8 border-t border-white/10 pt-7">
      <div
        role="tablist"
        aria-label="RSA Digital Studio-এর লক্ষ্য ও মূল্যবোধ"
        className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#0E071B]/80 p-1.5"
      >
        {pillars.map((pillar) => {
          const isActive = pillar.key === activePillar;
          return (
            <button
              key={pillar.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActivePillar(pillar.key)}
              className={`relative shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                isActive ? 'text-white' : 'text-[#BEB4D6] hover:bg-white/5 hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="aboutPillarTab"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-lg bg-[#A855F7]"
                />
              )}
              <span className="relative z-10">{pillar.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 min-h-[160px] rounded-2xl border border-white/10 bg-[#190D30]/70 p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPillar.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
          >
            <p className="text-xs font-medium text-[#C084FC]">{currentPillar.label}</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-white">
              {currentPillar.heading}
            </h3>

            {currentPillar.body && (
              <p className="mt-3 text-sm leading-relaxed text-[#BEB4D6]">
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
                    transition={{ duration: 0.22, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0E071B]/60 px-3 py-2 text-sm text-white/95"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A855F7]" />
                    <span>{val}</span>
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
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
    step: '০১',
    title: 'আবিষ্কার ও পরামর্শ',
    subtitle: 'ব্যবসায়িক লক্ষ্য, অডিয়েন্স ও স্কোপ নির্ধারণ',
    description:
      'প্রজেক্টের স্কোপ বা প্রযুক্তিগত কাঠামো নির্ধারণের আগে আমরা আপনার ব্যবসায়িক লক্ষ্য, টার্গেট অডিয়েন্স এবং সীমাবদ্ধতাগুলো গভীরভাবে বিশ্লেষণ করি।',
    icon: Compass,
    clientInputs: ['ব্যবসায়িক লক্ষ্য ও সমস্যাবলি', 'টার্গেট কাস্টমার বা বাজারের ধারণা', 'পছন্দের ব্র্যান্ড রেফারেন্স'],
    studioOutputs: ['ডিসকভারি ব্রিফ ও প্রজেক্ট স্কোপ', 'কার্যকর চ্যানেল ও টেকনিক্যাল প্রস্তাবনা', 'প্রাথমিক সময়রেখা ও মাইলস্টোন তালিকা'],
    rolesInvolved: 'ক্লায়েন্ট স্ট্র্যাটেজিস্ট · সলিউশন লিড',
  },
  {
    step: '০২',
    title: 'পরিকল্পনা ও কৌশল',
    subtitle: 'রোডম্যাপ, ইউজার ফ্লো ও ক্রিয়েটিভ ব্লুপ্রিন্ট',
    description:
      'স্পষ্ট রোডম্যাপ, ক্রিয়েটিভ ডিরেকশন, সিস্টেম আর্কিটেকচার এবং চ্যানেল KPI-গুলোকে সুনির্দিষ্ট ডেলিভারি মাইলস্টোনে রূপান্তর করা হয়।',
    icon: Layers,
    clientInputs: ['ব্র্যান্ড অ্যাসেট বা প্রোডাক্ট তথ্য', 'কন্টেন্ট অনুমোদন ও মাইলস্টোন ফিডব্যাক'],
    studioOutputs: ['ওয়্যারফ্রেম, স্টোরিবোর্ড বা ক্যাম্পেইন ম্যাপ', 'ডাটাবেজ ও সিস্টেম আর্কিটেকচার ডক', 'সাপ্তাহিক স্প্রিন্ট ও রিভিউ পরিকল্পনা'],
    rolesInvolved: 'ক্রিয়েটিভ ডিরেক্টর · আর্কিটেক্ট · গ্রোথ প্ল্যানার',
  },
  {
    step: '০৩',
    title: 'সৃজনশীল বাস্তবায়ন',
    subtitle: 'ডিজাইন, মোশন ও ফুল-স্ট্যাক ইঞ্জিনিয়ারিং',
    description:
      'আমাদের ডিজাইনার, মোশন ডিরেক্টর, গ্রোথ স্ট্র্যাটেজিস্ট এবং ফুল-স্ট্যাক ইঞ্জিনিয়াররা সমন্বিতভাবে আধুনিক ও প্রোডাকশন-রেডি সমাধান তৈরি করেন।',
    icon: Sparkles,
    clientInputs: ['মাঝপথের প্রিভিউ ও রিভিশন মতামত', 'টেস্টিং পরিবেশে বাস্তব প্রোডাক্ট যাচাই'],
    studioOutputs: ['ইন্টারেক্টিভ ডিজাইন ও ২ডি মোশন অ্যাসেট', 'রেসপনসিভ ওয়েব ও কাস্টম অ্যাডমিন প্যানেল', 'লাইভ অ্যাড ক্যাম্পেইন ও A/B ভ্যারিয়েন্ট'],
    rolesInvolved: 'UI/UX ও গ্রাফিক্স · মোশন এডিটর · ফুল-স্ট্যাক টিম',
  },
  {
    step: '০৪',
    title: 'ডেলিভারি ও সহায়তা',
    subtitle: 'QA পরীক্ষা, নিরাপদ রিলিজ ও চলমান স্কেলিং',
    description:
      'নিখুঁত QA, নিরাপদ ডেপ্লয়মেন্ট, ক্যাম্পেইন অপ্টিমাইজেশন এবং দীর্ঘমেয়াদী টেকনিক্যাল সহায়তার মাধ্যমে প্রতিটি প্রজেক্টের সর্বোচ্চ কার্যকারিতা নিশ্চিত করা হয়।',
    icon: Rocket,
    clientInputs: ['চূড়ান্ত অনুমোদন ও টিম হ্যান্ডঅফ সেশন'],
    studioOutputs: ['লাইভ প্রোডাকশন রিলিজ ও সোর্স ফাইল', 'টিম ব্যবহারিক গাইড ও ট্রেনিং', 'লঞ্চ-পরবর্তী মনিটরিং ও অপ্টিমাইজেশন'],
    rolesInvolved: 'QA ও ডেপ্লয়মেন্ট ইঞ্জিনিয়ার · অ্যাকাউন্ট পার্টনার',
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
      {/* Control strip + interactive progress rail */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveIdx(
                (prev) => (prev - 1 + INTERACTIVE_PROCESS_STEPS.length) % INTERACTIVE_PROCESS_STEPS.length
              )
            }
            aria-label="পূর্ববর্তী ধাপ"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#190D30] text-white transition-colors hover:border-[#A855F7]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setActiveIdx((prev) => (prev + 1) % INTERACTIVE_PROCESS_STEPS.length)
            }
            aria-label="পরবর্তী ধাপ"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#190D30] text-white transition-colors hover:border-[#A855F7]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsAutoPlaying((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#190D30] px-3 py-2 text-xs font-medium text-[#BEB4D6] transition-colors hover:border-[#A855F7] hover:text-white"
          >
            {isAutoPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 text-[#C084FC]" />
                <span>অটো-প্রিভিউ থামান</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[#C084FC]" />
                <span>স্বয়ংক্রিয়ভাবে দেখুন</span>
              </>
            )}
          </button>
        </div>

        <p className="font-mono text-xs text-[#BEB4D6] tabular-nums">
          ধাপ {current.step} / ০৪
        </p>
      </div>

      {/* Interactive 4-Step Selector Cards */}
      <div className="relative mt-6">
        <div
          aria-hidden="true"
          className="mb-4 hidden h-[2px] w-full overflow-hidden rounded-full bg-white/10 lg:block"
        >
          <motion.div
            className="h-full origin-left bg-gradient-to-r from-[#8B5CF6] to-[#C084FC]"
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          />
        </div>

        <div
          role="tablist"
          aria-label="কাজের চারটি ধাপ"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {INTERACTIVE_PROCESS_STEPS.map((item, idx) => {
            const isActive = idx === activeIdx;
            const CardIcon = item.icon;
            return (
              <button
                key={item.step}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveIdx(idx);
                  setIsAutoPlaying(false);
                }}
                className={`relative flex flex-col items-start rounded-2xl border p-5 text-left transition-colors ${
                  isActive
                    ? 'border-[#A855F7] bg-[#190D30]'
                    : 'border-white/10 bg-[#190D30]/50 hover:border-white/25 hover:bg-[#190D30]/80'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="processActiveBar"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-x-5 top-0 h-[2px] rounded-full bg-[#C084FC]"
                  />
                )}
                <div className="flex w-full items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-[#C084FC] tabular-nums">
                    {item.step}.
                  </span>
                  <CardIcon
                    className={`h-4 w-4 transition-colors ${
                      isActive ? 'text-[#C084FC]' : 'text-[#BEB4D6]/60'
                    }`}
                  />
                </div>
                <h3 className="mt-3 font-display text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#BEB4D6]">{item.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Expanded Informative Stage for Active Step */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className="mt-6 grid grid-cols-1 gap-6 rounded-2xl border border-[#A855F7]/25 bg-[#190D30]/90 p-6 lg:grid-cols-12 lg:p-8"
        >
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#A855F7]/35 bg-[#0E071B] text-[#C084FC]">
                  <StepIcon className="h-5 w-5" />
                </div>
                <div>
                  <span className="font-mono text-xs font-medium text-[#C084FC]">
                    ধাপ {current.step}
                  </span>
                  <h3 className="font-display text-xl font-semibold text-white">
                    {current.title}
                  </h3>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#BEB4D6]">{current.description}</p>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4">
              <p className="text-xs font-medium text-[#C084FC]">যুক্ত টিম ভূমিকা</p>
              <p className="mt-1 text-xs text-white/90">{current.rolesInvolved}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-xl border border-white/10 bg-[#0E071B]/75 p-5">
              <p className="text-xs font-medium text-[#BEB4D6]">ক্লায়েন্ট ইনপুট (আপনার অংশ)</p>
              <ul className="mt-3 space-y-2.5">
                {current.clientInputs.map((item, i) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.24, delay: i * 0.06, ease: EASE_OUT_EXPO }}
                    className="flex items-start gap-2 text-sm text-white/90"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C084FC]" />
                    <span>{item}</span>
                  </motion.li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#A855F7]/25 bg-[#0E071B]/90 p-5">
              <p className="text-xs font-medium text-[#C084FC]">স্টুডিও আউটপুট (আমাদের ডেলিভারি)</p>
              <ul className="mt-3 space-y-2.5">
                {current.studioOutputs.map((item, i) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.24, delay: 0.08 + i * 0.06, ease: EASE_OUT_EXPO }}
                    className="flex items-start gap-2 text-sm text-white"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A855F7]" />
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
