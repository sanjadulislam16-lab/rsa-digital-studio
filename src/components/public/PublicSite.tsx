import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Mail,
  Menu,
  MessageCircle,
  Play,
  Send,
  Shield,
  X,
} from 'lucide-react';
import type {
  PortfolioProject,
  ServiceItem,
  TeamMember,
  Testimonial,
  WebsiteSettings,
} from '../../types/studio';
import {
  PortfolioDetailModal,
  SafeMediaImage,
  ServiceDetailModal,
  TeamAvatarVisual,
  TeamMemberModal,
  TestimonialSubmissionModal,
} from './PublicModals';
import {
  HeroCapabilityStage,
  InteractiveAboutShowcase,
  InteractiveProcessPipeline,
  ScrollProgressBar,
} from './InteractiveStudioVisuals';

interface PublicSiteProps {
  settings: WebsiteSettings;
  services: ServiceItem[];
  portfolio: PortfolioProject[];
  team: TeamMember[];
  testimonials: Testimonial[];
  onNavigateAdmin: () => void;
  onRefreshPublic: () => void;
}

const PORTFOLIO_CATEGORIES = [
  { value: 'All Projects', label: 'সব প্রজেক্ট' },
  { value: 'Digital Marketing', label: 'ডিজিটাল মার্কেটিং' },
  { value: 'Graphics Design', label: 'গ্রাফিক্স ডিজাইন' },
  { value: 'Video Editing', label: 'ভিডিও এডিটিং' },
  { value: 'Motion Graphics', label: 'মোশন গ্রাফিক্স' },
  { value: 'Web Development', label: 'ওয়েব ডেভেলপমেন্ট' },
  { value: 'Branding', label: 'ব্র্যান্ডিং' },
] as const;

const CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  PORTFOLIO_CATEGORIES.map((c) => [c.value, c.label])
);

const MARQUEE_ITEMS = [
  'ব্র্যান্ড আইডেন্টিটি সিস্টেম',
  'ফুল-স্ট্যাক ওয়েব ইঞ্জিনিয়ারিং',
  'মোশন গ্রাফিক্স ও ২ডি অ্যানিমেশন',
  'পারফরম্যান্স ডিজিটাল মার্কেটিং',
  'কাস্টম অ্যাডমিন ড্যাশবোর্ড',
  'হাই-রিটেনশন কমার্শিয়াল রিলস',
];

export function PublicSite({
  settings,
  services,
  portfolio,
  team,
  testimonials,
  onNavigateAdmin,
  onRefreshPublic,
}: PublicSiteProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [activeCategory, setActiveCategory] = React.useState<string>('All Projects');
  const [selectedService, setSelectedService] = React.useState<ServiceItem | null>(null);
  const [selectedProject, setSelectedProject] = React.useState<PortfolioProject | null>(null);
  const [selectedMember, setSelectedMember] = React.useState<TeamMember | null>(null);
  const [testimonialModalOpen, setTestimonialModalOpen] = React.useState(false);

  // Inquiry Form State
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [whatsapp, setWhatsapp] = React.useState('');
  const [companyName, setCompanyName] = React.useState('');
  const [requiredService, setRequiredService] = React.useState(
    services[0]?.title || 'ফুল-স্ট্যাক ওয়েব ডেভেলপমেন্ট'
  );
  const [projectDescription, setProjectDescription] = React.useState('');
  const [preferredDate, setPreferredDate] = React.useState('');
  const [preferredTime, setPreferredTime] = React.useState('');
  const [contactMethod, setContactMethod] = React.useState<
    'WhatsApp' | 'Email' | 'Google Meet' | 'Facebook Messenger'
  >('Google Meet');
  const [additionalNotes, setAdditionalNotes] = React.useState('');
  const [submittingInquiry, setSubmittingInquiry] = React.useState(false);
  const [inquiryError, setInquiryError] = React.useState('');
  const [inquiryResult, setInquiryResult] = React.useState<{
    inquiryCode: string;
    message: string;
  } | null>(null);

  // Quick Visitor Callback Form State
  const [cbName, setCbName] = React.useState('');
  const [cbEmail, setCbEmail] = React.useState('');
  const [cbPhone, setCbPhone] = React.useState('');
  const [cbNotes, setCbNotes] = React.useState('');
  const [cbSending, setCbSending] = React.useState(false);
  const [cbError, setCbError] = React.useState('');
  const [cbSuccess, setCbSuccess] = React.useState('');

  React.useEffect(() => {
    if (!requiredService && services[0]?.title) {
      setRequiredService(services[0].title);
    }
  }, [services, requiredService]);

  const filteredPortfolio = React.useMemo(() => {
    if (activeCategory === 'All Projects') return portfolio;
    return portfolio.filter((p) => p.category === activeCategory);
  }, [portfolio, activeCategory]);

  function scrollToContactWithService(serviceName: string) {
    const matched = services.find(
      (s) =>
        s.title.toLowerCase().includes(serviceName.toLowerCase()) ||
        serviceName.toLowerCase().includes(s.title.toLowerCase()) ||
        s.slug.toLowerCase().includes(serviceName.toLowerCase().replace(/\s+/g, '-'))
    );
    if (matched) {
      setRequiredService(matched.title);
    } else if (serviceName) {
      setRequiredService(serviceName);
    }
    const el = document.getElementById('contact');
    el?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    setInquiryError('');
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedWhatsapp = whatsapp.trim();
    const trimmedService = (requiredService || services[0]?.title || '').trim();
    const trimmedDescription = projectDescription.trim();

    if (trimmedName.length < 2) {
      setInquiryError('অনুগ্রহ করে কমপক্ষে ২ অক্ষরের পূর্ণ নাম লিখুন।');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setInquiryError('অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা দিন।');
      return;
    }
    if (trimmedWhatsapp.length < 5) {
      setInquiryError('অনুগ্রহ করে সঠিক WhatsApp নম্বর দিন (কমপক্ষে ৫ অক্ষর)।');
      return;
    }
    if (trimmedService.length < 2) {
      setInquiryError('অনুগ্রহ করে একটি সার্ভিস নির্বাচন করুন।');
      return;
    }
    if (trimmedDescription.length < 3) {
      setInquiryError('অনুগ্রহ করে আপনার প্রজেক্টের সংক্ষিপ্ত বিবরণ লিখুন।');
      return;
    }

    setSubmittingInquiry(true);
    try {
      const res = await fetch('/api/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          whatsapp: trimmedWhatsapp,
          companyName: companyName.trim(),
          requiredService: trimmedService,
          projectDescription: trimmedDescription,
          preferredDate,
          preferredTime,
          contactMethod,
          additionalNotes: additionalNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInquiryError(data.error || 'অনুগ্রহ করে প্রয়োজনীয় তথ্য সঠিকভাবে পূরণ করুন।');
      } else {
        setInquiryResult({
          inquiryCode: data.inquiryCode,
          message: data.message,
        });
        setFullName('');
        setEmail('');
        setWhatsapp('');
        setCompanyName('');
        setProjectDescription('');
        setPreferredDate('');
        setPreferredTime('');
        setAdditionalNotes('');
      }
    } catch {
      setInquiryError('অনুরোধ পাঠানোর সময় নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSubmittingInquiry(false);
    }
  }

  async function handleQuickCallbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCbError('');
    setCbSuccess('');
    if (cbName.trim().length < 2) {
      setCbError('আপনার পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
      return;
    }
    if (cbPhone.trim().length < 5) {
      setCbError('সঠিক ফোন বা WhatsApp নম্বর দিন।');
      return;
    }
    setCbSending(true);
    try {
      let sessionKey = '';
      try {
        sessionKey = window.sessionStorage.getItem('rsa_visitor_session') || '';
      } catch {
        sessionKey = '';
      }
      const res = await fetch('/api/public/visitor-checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionKey,
          fullName: cbName.trim(),
          email: cbEmail.trim(),
          phone: cbPhone.trim(),
          notes: cbNotes.trim() || 'Quick callback request from website',
          sourcePage: '/#contact',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCbError(data.error || 'তথ্য পাঠানো সম্ভব হয়নি।');
      } else {
        setCbSuccess(data.message || 'আপনার নাম্বার ও জিমেইল সফলভাবে সংরক্ষিত হয়েছে।');
        setCbName('');
        setCbEmail('');
        setCbPhone('');
        setCbNotes('');
      }
    } catch {
      setCbError('নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setCbSending(false);
    }
  }

  const whatsappDigits = (settings.whatsappNumber || '').replace(/[^0-9]/g, '');

  return (
    <div className="min-h-screen bg-[#0E071B] text-white">
      <ScrollProgressBar />
      {/* Sticky 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0E071B]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#home"
            className="shrink-0 whitespace-nowrap font-display text-lg font-bold tracking-tight text-white"
          >
            {settings.logoText || settings.brandName}
          </a>

          <nav
            aria-label="প্রধান নেভিগেশন"
            className="hidden items-center gap-7 text-sm font-medium text-[#BEB4D6] lg:flex"
          >
            <a
              href="#home"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              হোম
            </a>
            <a
              href="#about"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              আমাদের সম্পর্কে
            </a>
            <a
              href="#services"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              সার্ভিস
            </a>
            <a
              href="#portfolio"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              পোর্টফোলিও
            </a>
            <a
              href="#team"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              আমাদের টিম
            </a>
            <a
              href="#contact"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              যোগাযোগ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <a
              href="#contact"
              className="hidden shrink-0 whitespace-nowrap rounded-lg bg-[#A855F7] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#9333EA] sm:inline-flex"
            >
              একসাথে কাজ করি
            </a>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'নেভিগেশন মেনু বন্ধ করুন' : 'নেভিগেশন মেনু খুলুন'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 text-white lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              aria-label="মোবাইল নেভিগেশন"
              className="border-t border-white/10 bg-[#190D30] px-6 py-4 lg:hidden"
            >
              <div className="flex flex-col gap-2">
                {[
                  ['হোম', '#home'],
                  ['আমাদের সম্পর্কে', '#about'],
                  ['সার্ভিস', '#services'],
                  ['পোর্টফোলিও', '#portfolio'],
                  ['আমাদের টিম', '#team'],
                  ['যোগাযোগ', '#contact'],
                ].map(([label, href]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#BEB4D6] hover:bg-white/5 hover:text-white"
                  >
                    {label}
                  </a>
                ))}
                <a
                  href="#contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 inline-flex items-center justify-center rounded-lg bg-[#A855F7] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9333EA]"
                >
                  একসাথে কাজ করি
                </a>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* 2. Hero Section */}
        <section id="home" className="border-b border-white/10">
          <div className="mx-auto max-w-[1280px] px-6 py-16 lg:py-24">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col justify-center lg:col-span-6"
              >
                <p className="text-sm font-medium text-[#C084FC]">{settings.tagline}</p>
                <h1
                  className="mt-4 max-w-2xl font-display font-semibold tracking-tight text-white"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                    lineHeight: 1.15,
                    textWrap: 'balance',
                  }}
                >
                  {settings.heroHeadline}
                </h1>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-[#BEB4D6]">
                  {settings.heroDescription}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <a
                    href="#contact"
                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#A855F7] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#9333EA]"
                  >
                    <span>প্রজেক্ট শুরু করুন</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#portfolio"
                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-[#190D30]/80 px-6 py-3 text-sm font-medium text-white transition-colors hover:border-[#A855F7]/60 hover:bg-[#190D30]"
                  >
                    <span>আমাদের কাজ দেখুন</span>
                  </a>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6"
              >
                <motion.div
                  whileHover={{ scale: 1.012 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-[#A855F7]/25 bg-[#190D30]"
                >
                  <SafeMediaImage
                    src={settings.heroImageUrl}
                    alt="RSA Digital Studio ক্রিয়েটিভ ও প্রযুক্তিগত শোকেস"
                    fallbackTitle="RSA Digital Studio"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#0E071B]/60 via-transparent to-[#A855F7]/15" />
                </motion.div>
              </motion.div>
            </div>

            {/* Interactive Informative 4-Department Studio Capability Stage */}
            <HeroCapabilityStage
              services={services}
              onSelectServiceInquiry={scrollToContactWithService}
            />
          </div>

          {/* Studio Capability Marquee Strip */}
          <div className="overflow-hidden border-t border-white/10 bg-[#130926] py-3.5">
            <div className="animate-studio-marquee flex w-max items-center gap-8 whitespace-nowrap text-xs font-medium tracking-wide text-[#C4B5FD]">
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
                <React.Fragment key={`${item}-${idx}`}>
                  <span>{item}</span>
                  <span aria-hidden="true" className="text-[#A855F7]">
                    ·
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>
        </section>

        {/* 3. About Us */}
        <section id="about" className="border-b border-white/10 bg-[#130926]">
          <div className="mx-auto max-w-[1280px] px-6 py-20">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5"
              >
                <div className="h-full min-h-[280px] overflow-hidden rounded-2xl border border-[#A855F7]/20 bg-[#190D30]">
                  <SafeMediaImage
                    src={settings.aboutImageUrl}
                    alt="RSA Digital Studio কর্মপরিবেশ"
                    fallbackTitle="RSA Digital Studio"
                    className="h-full w-full object-cover"
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col justify-center lg:col-span-7"
              >
                <p className="text-sm font-medium text-[#C084FC]">RSA Digital Studio পরিচিতি</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                  নিখুঁত মান ও টেকসই ডিজিটাল প্রবৃদ্ধির বিশ্বস্ত অংশীদার
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#BEB4D6]">
                  {settings.aboutIntro}
                </p>

                <InteractiveAboutShowcase settings={settings} />
              </motion.div>
            </div>
          </div>
        </section>

        {/* 4. Services (Never display service prices) */}
        <section id="services" className="border-b border-white/10">
          <div className="mx-auto max-w-[1280px] px-6 py-20">
            <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-8 md:flex-row md:items-end">
              <div>
                <p className="text-sm font-medium text-[#C084FC]">আমাদের বিশেষায়িত সেবাসমূহ</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                  চারটি সমন্বিত ডিজিটাল সমাধান বিভাগ
                </h2>
              </div>
              <p className="text-sm font-medium text-white/95">
                কাস্টম সলিউশন – আসুন আপনার প্রজেক্ট নিয়ে আলোচনা করি।
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              {services.map((service, index) => (
                <motion.article
                  key={service.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.4,
                    delay: index * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -4 }}
                  className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#190D30]/80 p-7 transition-colors hover:border-[#A855F7]/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-mono text-sm font-medium text-[#C084FC] tabular-nums">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      <span className="text-xs text-[#BEB4D6]">{service.tagline}</span>
                    </div>

                    <h3 className="mt-3 font-display text-2xl font-semibold text-white">
                      {service.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#BEB4D6]">
                      {service.description}
                    </p>

                    <div className="mt-6 grid grid-cols-1 gap-2 border-t border-white/10 pt-5 sm:grid-cols-2">
                      {service.features.map((feature) => (
                        <div
                          key={feature}
                          className="flex items-center gap-2 text-sm text-white/90"
                        >
                          <span className="h-1 w-1 shrink-0 rounded-full bg-[#A855F7]" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                    <button
                      type="button"
                      onClick={() => setSelectedService(service)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-white transition-colors hover:text-[#C084FC]"
                    >
                      <span>বিস্তারিত দেখুন</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToContactWithService(service.title)}
                      className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#A855F7] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#9333EA]"
                    >
                      <span>প্রজেক্ট ইনকোয়ারি</span>
                    </button>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Portfolio */}
        <section id="portfolio" className="border-b border-white/10 bg-[#130926]">
          <div className="mx-auto max-w-[1280px] px-6 py-20">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div>
                <p className="text-sm font-medium text-[#C084FC]">নির্বাচিত কাজসমূহ</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                  পোর্টফোলিও ও কেস স্টাডি
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="ক্যাটাগরি অনুযায়ী পোর্টফোলিও ফিল্টার"
                className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#190D30] p-1.5"
              >
                {PORTFOLIO_CATEGORIES.map((category) => {
                  const active = activeCategory === category.value;
                  return (
                    <button
                      key={category.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveCategory(category.value)}
                      className={`relative shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        active ? 'text-white' : 'text-[#BEB4D6] hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="portfolioFilterHighlight"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-[#A855F7]"
                        />
                      )}
                      <span className="relative z-10">{category.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredPortfolio.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-white/10 bg-[#190D30]/60 p-12 text-center">
                <p className="text-base text-[#BEB4D6]">
                  {CATEGORY_LABEL_MAP[activeCategory] || activeCategory} ক্যাটাগরিতে এখনো কোনো প্রকাশিত প্রজেক্ট নেই।
                </p>
              </div>
            ) : (
              <motion.div
                layout
                className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
              >
                {filteredPortfolio.map((project, idx) => {
                  return (
                    <motion.article
                      layout
                      key={project.id}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.12 }}
                      transition={{
                        duration: 0.38,
                        delay: (idx % 3) * 0.06,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      whileHover={{ y: -4 }}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#190D30] transition-colors hover:border-[#A855F7]/60"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedProject(project)}
                        aria-label={`${project.title} বিস্তারিত দেখুন`}
                        className="relative block aspect-[16/10] w-full overflow-hidden bg-[#0E071B] text-left"
                      >
                        <SafeMediaImage
                          src={project.thumbnail}
                          alt={project.title}
                          fallbackTitle={project.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        {project.videoUrl && (
                          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md border border-[#A855F7]/40 bg-[#0E071B]/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                            <Play className="h-3 w-3 fill-[#A855F7] text-[#A855F7]" />
                            <span>ভিডিও প্রিভিউ</span>
                          </span>
                        )}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#190D30]/80 via-transparent to-transparent" />
                      </button>

                      <div className="flex flex-1 flex-col justify-between p-6">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#BEB4D6]">
                            <span>{CATEGORY_LABEL_MAP[project.category] || project.category}</span>
                            {project.completionDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{project.completionDate}</span>
                              </>
                            )}
                            {project.isFeatured && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#C084FC]">ফিচার্ড</span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-2 font-display text-xl font-semibold text-white">
                            {project.title}
                          </h3>
                          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#BEB4D6]">
                            {project.description}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                          <span className="truncate text-xs text-[#BEB4D6]">
                            {project.tools.slice(0, 3).join(' · ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedProject(project)}
                            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium text-white hover:text-[#C084FC]"
                          >
                            <span>প্রিভিউ দেখুন</span>
                            <ArrowUpRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
            )}
          </div>
        </section>

        {/* 6. Our Team */}
        <section id="team" className="border-b border-white/10">
          <div className="mx-auto max-w-[1280px] px-6 py-20">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#C084FC]">নেতৃত্ব ও বিশেষজ্ঞ টিম</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                আমাদের মূল স্টুডিও টিম
              </h2>
              <p className="mt-3 text-base text-[#BEB4D6]">
                প্রতিটি প্রজেক্ট ব্র্যান্ড, কোড, মোশন এবং গ্রোথ বিশেষজ্ঞ আমাদের নিবেদিত টিমের সরাসরি
                তত্ত্বাবধানে পরিচালিত হয়।
              </p>
            </div>

            {team.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-white/10 bg-[#190D30]/60 p-12 text-center">
                <p className="text-base text-[#BEB4D6]">
                  এখনো কোনো টিম মেম্বার যুক্ত করা হয়নি। অ্যাডমিন প্যানেলের Team Management থেকে টিম মেম্বার যুক্ত করুন।
                </p>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {team.map((member, index) => (
                  <motion.article
                    key={member.id}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: 0.38,
                      delay: (index % 4) * 0.07,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -4 }}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#190D30]/80 p-6 transition-colors hover:border-[#A855F7]/50"
                  >
                    <div>
                      <TeamAvatarVisual member={member} />
                      <h3 className="mt-5 font-display text-lg font-semibold text-white">
                        {member.name}
                      </h3>
                      <p className="mt-0.5 text-sm text-[#C084FC]">{member.designation}</p>
                      <p className="mt-3 text-sm leading-relaxed text-[#BEB4D6]">{member.bio}</p>
                    </div>

                    <div className="mt-5 border-t border-white/10 pt-4">
                      <p className="text-xs leading-relaxed text-white/85">
                        {member.skills.join(' · ')}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedMember(member)}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#C084FC] hover:underline"
                      >
                        <span>প্রোফাইল দেখুন</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 7. Working Process */}
        <section id="process" className="border-b border-white/10 bg-[#130926]">
          <div className="mx-auto max-w-[1280px] px-6 py-20">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#C084FC]">আমাদের কর্মপদ্ধতি</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                ধারণা থেকে চূড়ান্ত ডেলিভারির চারটি ধাপ
              </h2>
            </div>

            <InteractiveProcessPipeline />
          </div>
        </section>

        {/* 8. Testimonials (Strictly Admin-Approved Only, Never Fabricated) */}
        <section className="border-b border-white/10">
          <div className="mx-auto max-w-[1280px] px-6 py-20">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-medium text-[#C084FC]">ক্লায়েন্ট অভিজ্ঞতা</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                  যাচাইকৃত ক্লায়েন্ট মতামত
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTestimonialModalOpen(true)}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white transition-colors hover:border-[#A855F7] hover:bg-white/5"
              >
                <span>প্রজেক্ট ফিডব্যাক জমা দিন</span>
              </button>
            </div>

            {testimonials.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-white/10 bg-[#190D30]/50 p-10 text-center">
                <p className="text-base font-medium text-white">
                  আমাদের স্টুডিও টিমের যাচাই ও অনুমোদনের পর ক্লায়েন্ট মতামত এখানে প্রদর্শিত হয়।
                </p>
                <p className="mt-2 text-sm text-[#BEB4D6]">
                  RSA Digital Studio-এর সাথে কাজ করে থাকলে আপনার বাস্তব অভিজ্ঞতা শেয়ার করুন।
                </p>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {testimonials.map((t) => (
                  <blockquote
                    key={t.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#190D30]/80 p-6"
                  >
                    <p className="text-sm leading-relaxed text-white/95">“{t.feedback}”</p>
                    <footer className="mt-6 border-t border-white/10 pt-4">
                      <p className="font-display text-sm font-semibold text-white">
                        {t.clientName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#BEB4D6]">
                        {[t.company, t.projectCategory].filter(Boolean).join(' · ')}
                      </p>
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 9. Contact & Project Booking */}
        <section id="contact" className="bg-[#130926]">
          <div className="mx-auto max-w-[1280px] px-6 py-20">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-[#C084FC]">নতুন প্রজেক্ট শুরু করুন</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                  চলুন, একসাথে অসাধারণ কিছু তৈরি করি।
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#BEB4D6]">
                  আপনার প্রজেক্টের লক্ষ্য ও সুবিধাজনক সময় জানান। কোনো মিটিং অনুরোধ স্বয়ংক্রিয়ভাবে
                  নিশ্চিত হয় না—আমাদের টিম পর্যালোচনা করে চূড়ান্ত সময় ও Google Meet লিংক পাঠাবে।
                </p>

                <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
                  <p className="text-xs font-medium tracking-wider text-[#BEB4D6]">
                    সরাসরি যোগাযোগের মাধ্যম
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <a
                      href={`https://wa.me/${whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#190D30] px-4 py-2.5 text-sm font-medium text-white hover:border-[#A855F7]"
                    >
                      <MessageCircle className="h-4 w-4 text-[#C084FC]" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#190D30] px-4 py-2.5 text-sm font-medium text-white hover:border-[#A855F7]"
                    >
                      <Mail className="h-4 w-4 text-[#C084FC]" />
                      <span>ইমেইল</span>
                    </a>
                    <a
                      href={settings.messengerUrl || 'https://m.me'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#190D30] px-4 py-2.5 text-sm font-medium text-white hover:border-[#A855F7]"
                    >
                      <Send className="h-4 w-4 text-[#C084FC]" />
                      <span>Messenger</span>
                    </a>
                  </div>
                </div>

                <div className="mt-8 rounded-2xl border border-white/10 bg-[#190D30]/80 p-5">
                  <p className="text-sm font-medium text-white">
                    দ্রুত কলব্যাক / ভিজিটর কন্টাক্ট
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#BEB4D6]">
                    সংক্ষেপে আপনার নাম, Gmail এবং ফোন নম্বর দিলে আমাদের টিম সরাসরি যোগাযোগ করবে।
                  </p>
                  <form onSubmit={handleQuickCallbackSubmit} className="mt-4 space-y-2.5">
                    {cbError && (
                      <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                        {cbError}
                      </div>
                    )}
                    {cbSuccess && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                        {cbSuccess}
                      </div>
                    )}
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={cbName}
                      onChange={(e) => setCbName(e.target.value)}
                      placeholder="আপনার নাম *"
                      className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="email"
                        value={cbEmail}
                        onChange={(e) => setCbEmail(e.target.value)}
                        placeholder="Gmail / ইমেইল (ঐচ্ছিক)"
                        className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                      />
                      <input
                        type="tel"
                        required
                        minLength={5}
                        value={cbPhone}
                        onChange={(e) => setCbPhone(e.target.value)}
                        placeholder="ফোন / WhatsApp নম্বর *"
                        className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={cbNotes}
                        onChange={(e) => setCbNotes(e.target.value)}
                        placeholder="কী বিষয়ে কথা বলতে চান (ঐচ্ছিক)"
                        className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={cbSending}
                        className="shrink-0 rounded-lg bg-[#A855F7] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9333EA] disabled:opacity-60"
                      >
                        {cbSending ? 'পাঠানো হচ্ছে...' : 'কলব্যাক পাঠান'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-[#A855F7]/20 bg-[#190D30] p-6 sm:p-8">
                  {inquiryResult ? (
                    <div className="py-10 text-center">
                      <CheckCircle2 className="mx-auto h-12 w-12 text-[#A855F7]" />
                      <h3 className="mt-4 font-display text-2xl font-semibold text-white">
                        অনুরোধ সফলভাবে গৃহীত হয়েছে
                      </h3>
                      <p className="mt-2 font-mono text-sm text-[#C084FC] tabular-nums">
                        রেফারেন্স নম্বর: {inquiryResult.inquiryCode}
                      </p>
                      <p className="mx-auto mt-3 max-w-md text-sm text-[#BEB4D6]">
                        {inquiryResult.message}
                      </p>
                      <button
                        type="button"
                        onClick={() => setInquiryResult(null)}
                        className="mt-6 rounded-lg bg-[#A855F7] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9333EA]"
                      >
                        নতুন ইনকোয়ারি পাঠান
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleInquirySubmit} className="space-y-4">
                      {inquiryError && (
                        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                          {inquiryError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-name"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            পূর্ণ নাম *
                          </label>
                          <input
                            id="inq-name"
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="আপনার পূর্ণ নাম"
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="inq-email"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            ইমেইল ঠিকানা *
                          </label>
                          <input
                            id="inq-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@company.com"
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-whatsapp"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            WhatsApp নম্বর *
                          </label>
                          <input
                            id="inq-whatsapp"
                            type="tel"
                            required
                            minLength={5}
                            value={whatsapp}
                            onChange={(e) => setWhatsapp(e.target.value)}
                            placeholder="+880 1XXX-XXXXXX"
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="inq-company"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            প্রতিষ্ঠানের নাম (ঐচ্ছিক)
                          </label>
                          <input
                            id="inq-company"
                            type="text"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="আপনার কোম্পানি বা ব্র্যান্ড"
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-service"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            প্রয়োজনীয় সার্ভিস *
                          </label>
                          <select
                            id="inq-service"
                            value={requiredService}
                            onChange={(e) => setRequiredService(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                          >
                            {services.map((s) => (
                              <option key={s.id} value={s.title}>
                                {s.title}
                              </option>
                            ))}
                            <option value="ব্র্যান্ডিং ও আইডেন্টিটি">ব্র্যান্ডিং ও আইডেন্টিটি</option>
                            <option value="মাল্টি-সার্ভিস পার্টনারশিপ">
                              মাল্টি-সার্ভিস পার্টনারশিপ
                            </option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="inq-contact-method"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            পছন্দের যোগাযোগ মাধ্যম *
                          </label>
                          <select
                            id="inq-contact-method"
                            value={contactMethod}
                            onChange={(e) =>
                              setContactMethod(
                                e.target.value as
                                  | 'WhatsApp'
                                  | 'Email'
                                  | 'Google Meet'
                                  | 'Facebook Messenger'
                              )
                            }
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                          >
                            <option value="Google Meet">Google Meet</option>
                            <option value="WhatsApp">WhatsApp</option>
                            <option value="Email">Email</option>
                            <option value="Facebook Messenger">Facebook Messenger</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="inq-description"
                          className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                        >
                          প্রজেক্টের বিবরণ *
                        </label>
                        <textarea
                          id="inq-description"
                          required
                          minLength={3}
                          rows={4}
                          value={projectDescription}
                          onChange={(e) => setProjectDescription(e.target.value)}
                          placeholder="আপনার প্রজেক্টের লক্ষ্য, ডেলিভারেবল এবং সম্ভাব্য সময়সীমা লিখুন..."
                          className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-date"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            পছন্দের মিটিং তারিখ
                          </label>
                          <input
                            id="inq-date"
                            type="date"
                            value={preferredDate}
                            onChange={(e) => setPreferredDate(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="inq-time"
                            className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                          >
                            পছন্দের মিটিং সময়
                          </label>
                          <input
                            id="inq-time"
                            type="time"
                            value={preferredTime}
                            onChange={(e) => setPreferredTime(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white focus:border-[#A855F7] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="inq-notes"
                          className="mb-1.5 block text-xs font-medium text-[#BEB4D6]"
                        >
                          অতিরিক্ত নোট
                        </label>
                        <input
                          id="inq-notes"
                          type="text"
                          value={additionalNotes}
                          onChange={(e) => setAdditionalNotes(e.target.value)}
                          placeholder="রেফারেন্স লিংক বা টাইমজোন সংক্রান্ত তথ্য"
                          className="w-full rounded-lg border border-white/15 bg-[#0E071B] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#A855F7] focus:outline-none"
                        />
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={submittingInquiry}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#A855F7] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#9333EA] disabled:opacity-60"
                        >
                          <span>
                            {submittingInquiry
                              ? 'অনুরোধ পাঠানো হচ্ছে...'
                              : 'প্রজেক্ট ইনকোয়ারি ও মিটিং অনুরোধ পাঠান'}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 10. Footer */}
      <footer className="border-t border-white/10 bg-[#0E071B]">
        <div className="mx-auto max-w-[1280px] px-6 py-14">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="font-display text-lg font-bold text-white">{settings.brandName}</p>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#BEB4D6]">
                {settings.footerDescription}
              </p>
              <p className="mt-4 text-xs text-[#BEB4D6]">{settings.locationText}</p>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold tracking-wider text-white">নেভিগেশন</p>
              <ul className="mt-3 space-y-2 text-sm text-[#BEB4D6]">
                <li>
                  <a href="#home" className="hover:text-white">
                    হোম
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-white">
                    আমাদের সম্পর্কে
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-white">
                    সার্ভিস
                  </a>
                </li>
                <li>
                  <a href="#portfolio" className="hover:text-white">
                    পোর্টফোলিও
                  </a>
                </li>
                <li>
                  <a href="#team" className="hover:text-white">
                    আমাদের টিম
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <p className="text-xs font-semibold tracking-wider text-white">সেবাসমূহ</p>
              <ul className="mt-3 space-y-2 text-sm text-[#BEB4D6]">
                {services.map((s) => (
                  <li key={s.id}>
                    <a href="#services" className="hover:text-white">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold tracking-wider text-white">যোগাযোগ</p>
              <ul className="mt-3 space-y-2 text-sm text-[#BEB4D6]">
                <li>
                  <a href={`mailto:${settings.contactEmail}`} className="hover:text-white">
                    {settings.contactEmail}
                  </a>
                </li>
                <li>
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white"
                  >
                    WhatsApp স্টুডিও
                  </a>
                </li>
                {Object.entries(settings.socialLinks || {}).map(([name, url]) =>
                  url ? (
                    <li key={name}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 capitalize hover:text-white"
                      >
                        <span>{name}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                  ) : null
                )}
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
            <p className="text-xs text-[#BEB4D6]">{settings.copyrightText}</p>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#BEB4D6] transition-colors hover:text-white"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>অ্যাডমিন পোর্টাল</span>
            </button>
          </div>
        </div>
      </footer>

      <ServiceDetailModal
        service={selectedService}
        onClose={() => setSelectedService(null)}
        onInquire={scrollToContactWithService}
      />
      <PortfolioDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onInquire={scrollToContactWithService}
      />
      <TeamMemberModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
      />
      <TestimonialSubmissionModal
        open={testimonialModalOpen}
        onClose={() => setTestimonialModalOpen(false)}
        onSubmitted={onRefreshPublic}
      />
    </div>
  );
}
