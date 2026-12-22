import React from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Globe,
  Linkedin,
  Mail,
  Menu,
  MessageCircle,
  Play,
  Send,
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
  InteractiveAboutShowcase,
  InteractiveProcessPipeline,
  ScrollProgressBar,
} from './InteractiveStudioVisuals';
import {
  HeroGlassStageVisual,
  LogoHoldAdminTrigger,
  RsaBrandLogo,
  SERVICE_3D_ARTWORKS,
} from './RsaBrandMark';
import {
  MagneticShimmerButton,
  PREMIUM_EASE,
  Tilt3DCard,
} from './Motion3DPrimitives';
import { Spinner } from '../common/LoadingSpinner';
import { ThemeToggleButton } from '../../lib/theme';
import {
  HeroStatCounter,
  KineticChars,
  KineticEyebrow,
  KineticLine,
  KineticWords,
  TypewriterAccent,
} from './AnimatedTypography';

const HAS_BENGALI = /[\u0980-\u09FF]/;
function preferEnglish(value: string | undefined, fallback: string): string {
  if (!value || !value.trim() || HAS_BENGALI.test(value)) return fallback;
  return value;
}

interface PublicSiteProps {
  settings: WebsiteSettings;
  services: ServiceItem[];
  portfolio: PortfolioProject[];
  team: TeamMember[];
  testimonials: Testimonial[];
  onNavigateAdmin: () => void;
  onRefreshPublic: () => void;
}

interface ShowcaseServiceCard {
  key: 'marketing' | 'graphics' | 'video' | 'fullstack';
  title: string;
  description: string;
  artwork: string;
  maskStyle: string;
  imgClass: string;
  matchTokens: string[];
  fallbackFeatures: string[];
  fallbackTagline: string;
}

const SHOWCASE_SERVICES: ShowcaseServiceCard[] = [
  {
    key: 'marketing',
    title: 'Digital Marketing',
    description:
      'Grow your online presence with data-driven acquisition funnels, high-converting ad campaigns, and audience strategy engineered for real ROI.',
    artwork: SERVICE_3D_ARTWORKS.marketing,
    maskStyle:
      'radial-gradient(ellipse 76% 74% at 50% 50%, #000 54%, rgba(0,0,0,0.45) 76%, transparent 95%)',
    imgClass: 'scale-[1.12]',
    matchTokens: ['marketing'],
    fallbackTagline: 'Performance Campaigns & Conversion Funnels',
    fallbackFeatures: [
      'Meta & Google Ads Management',
      'Audience & Funnel Architecture',
      'Social Content Calendar & Reporting',
    ],
  },
  {
    key: 'graphics',
    title: 'Graphics Design',
    description:
      'Craft unmistakable visual identities, crisp UI systems, and campaign creatives that elevate perception and turn first impressions into lasting trust.',
    artwork: SERVICE_3D_ARTWORKS.graphics,
    maskStyle:
      'radial-gradient(ellipse 84% 82% at 50% 50%, #000 62%, rgba(0,0,0,0.42) 84%, transparent 100%)',
    imgClass: 'scale-[1.03]',
    matchTokens: ['graphics', 'graphic', 'design'],
    fallbackTagline: 'Brand Identity, UI Visuals & Print Craft',
    fallbackFeatures: [
      'Logo & Complete Brand Guidelines',
      'UI/UX Interface & Design Systems',
      'Social Media & Packaging Creatives',
    ],
  },
  {
    key: 'video',
    title: 'Video Editing',
    description:
      'Transform raw footage into high-retention reels, commercial edits, and motion stories powered by crisp pacing, color grading, and sound design.',
    artwork: SERVICE_3D_ARTWORKS.video,
    maskStyle:
      'radial-gradient(ellipse 84% 82% at 50% 50%, #000 62%, rgba(0,0,0,0.42) 84%, transparent 100%)',
    imgClass: 'scale-[1.03]',
    matchTokens: ['video', 'motion'],
    fallbackTagline: 'Commercial Reels, Motion Graphics & Sound',
    fallbackFeatures: [
      'High-Retention Reels & Shorts',
      '2D Motion Graphics & Logo Reveals',
      'Color Grading & Sound Design',
    ],
  },
  {
    key: 'fullstack',
    title: 'Full Stack Development',
    description:
      'Build fast, secure, and scalable web applications—from bespoke marketing sites and custom admin dashboards to REST APIs and cloud deployments.',
    artwork: SERVICE_3D_ARTWORKS.fullstack,
    maskStyle:
      'radial-gradient(ellipse 84% 82% at 50% 50%, #000 62%, rgba(0,0,0,0.42) 84%, transparent 100%)',
    imgClass: 'scale-[1.03]',
    matchTokens: ['web', 'full stack', 'fullstack', 'development'],
    fallbackTagline: 'React, Node.js, APIs & Custom Admin Portals',
    fallbackFeatures: [
      'Custom Web Apps & Landing Pages',
      'Admin Dashboards & Database Sync',
      'Secure Authentication & REST APIs',
    ],
  },
];

const MARQUEE_ITEMS = [
  'Digital Marketing',
  'Graphics Design',
  'Video Editing',
  'Full Stack Development',
  'Brand Strategy',
  'UI/UX Systems',
  'Motion Graphics',
  'Web Engineering',
];

const PORTFOLIO_CATEGORIES = [
  { value: 'All Projects', label: 'All' },
  { value: 'Digital Marketing', label: 'Digital Marketing' },
  { value: 'Graphics Design', label: 'Graphics Design' },
  { value: 'Video Editing', label: 'Video Editing' },
  { value: 'Motion Graphics', label: 'Motion Graphics' },
  { value: 'Web Development', label: 'Web Development' },
  { value: 'Branding', label: 'Branding' },
] as const;

function MarqueeStar() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0 text-[#F16A4C]"
      fill="currentColor"
    >
      <path d="M12 0L14.8 9.2L24 12L14.8 14.8L12 24L9.2 14.8L0 12L9.2 9.2L12 0Z" />
    </svg>
  );
}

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
  const [servicesDropdownOpen, setServicesDropdownOpen] = React.useState(false);
  const [activeNav, setActiveNav] = React.useState<'home' | 'about' | 'services' | 'projects' | 'contact'>('home');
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
    services[0]?.title || 'Full Stack Development'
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

  function resolveServiceItem(card: ShowcaseServiceCard, idx: number): ServiceItem {
    const matched = services.find((s) => {
      const hay = `${s.title} ${s.slug} ${s.tagline}`.toLowerCase();
      return card.matchTokens.some((token) => hay.includes(token.toLowerCase()));
    });
    if (matched && !HAS_BENGALI.test(matched.title) && !HAS_BENGALI.test(matched.description)) {
      return matched;
    }
    return {
      id: 900 + idx,
      slug: card.key,
      title: card.title,
      tagline: card.fallbackTagline,
      description: card.description,
      features: card.fallbackFeatures,
      accentColor: '#E84388',
      imageUrl: card.artwork,
      displayOrder: idx + 1,
    };
  }

  function scrollToSection(id: string, navKey?: 'home' | 'about' | 'services' | 'projects' | 'contact') {
    if (navKey) setActiveNav(navKey);
    setMobileMenuOpen(false);
    setServicesDropdownOpen(false);
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth' });
  }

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
    setActiveNav('contact');
    const el = document.getElementById('contact');
    el?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    setInquiryError('');
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedWhatsapp = whatsapp.trim();
    const trimmedService = (requiredService || services[0]?.title || 'Full Stack Development').trim();
    const trimmedDescription = projectDescription.trim();

    if (trimmedName.length < 2) {
      setInquiryError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setInquiryError('Please provide a valid email address.');
      return;
    }
    if (trimmedWhatsapp.length < 5) {
      setInquiryError('Please enter a valid WhatsApp or phone number.');
      return;
    }
    if (trimmedService.length < 2) {
      setInquiryError('Please select a service.');
      return;
    }
    if (trimmedDescription.length < 3) {
      setInquiryError('Please add a brief description of your project.');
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
        setInquiryError(data.error || 'Could not submit inquiry. Please verify your fields.');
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
      setInquiryError('Network error while submitting your request.');
    } finally {
      setSubmittingInquiry(false);
    }
  }

  async function handleQuickCallbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCbError('');
    setCbSuccess('');
    if (cbName.trim().length < 2) {
      setCbError('Please enter your name (at least 2 characters).');
      return;
    }
    if (cbPhone.trim().length < 5) {
      setCbError('Please enter a valid phone or WhatsApp number.');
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
        setCbError(data.error || 'Failed to save your contact details.');
      } else {
        setCbSuccess(data.message || 'Your contact details have been saved. We will reach out shortly.');
        setCbName('');
        setCbEmail('');
        setCbPhone('');
        setCbNotes('');
      }
    } catch {
      setCbError('Network error. Please try again.');
    } finally {
      setCbSending(false);
    }
  }

  const rawDigits = (settings.whatsappNumber || '01608474429').replace(/[^0-9]/g, '');
  const whatsappDigits =
    rawDigits.length === 11 && rawDigits.startsWith('01')
      ? `88${rawDigits}`
      : rawDigits || '8801608474429';
  const displayWhatsapp = settings.whatsappNumber || '01608474429';
  const displayEmail = settings.contactEmail || 'rsa.digitalstudio@gmail.com';
  const facebookUrl =
    settings.socialLinks?.facebook ||
    settings.messengerUrl ||
    'https://www.facebook.com/share/1KzJom6dDr/?mibextid=wwXIfr';

  const heroSectionRef = React.useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const orbSlowY = useTransform(heroScrollProgress, [0, 1], [0, 70]);
  const orbFastY = useTransform(heroScrollProgress, [0, 1], [0, -55]);

  const studioHighlights = [
    { value: '4', label: 'Core Disciplines' },
    { value: '4-Step', label: 'Delivery Process' },
    {
      value: portfolio.length > 0 ? String(portfolio.length) : '100%',
      label: portfolio.length > 0 ? 'Published Projects' : 'Custom Crafted',
    },
    {
      value: team.length > 0 ? String(team.length) : '24/7',
      label: team.length > 0 ? 'Studio Specialists' : 'Direct Support',
    },
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#141414] text-[#F5F5F5]">
      <ScrollProgressBar />

      {/* Top Navigation & Centered 3-Column Editorial Hero */}
      <div ref={heroSectionRef} className="relative overflow-x-clip">
        {/* Ultra-subtle corner ambient glows preserving a clean matte obsidian backdrop */}
        <motion.div
          aria-hidden="true"
          style={{ y: orbSlowY }}
          className="pointer-events-none absolute -left-36 top-16 h-[400px] w-[400px] rounded-full bg-[#E84388]/[0.06] blur-[140px]"
        />
        <motion.div
          aria-hidden="true"
          style={{ y: orbFastY }}
          className="pointer-events-none absolute -right-32 top-10 h-[380px] w-[380px] rounded-full bg-[#F5A623]/[0.04] blur-[140px]"
        />

        {/* Sleek 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#141414]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-6 px-6 py-4">
            {/* Left Zone: RSA Brand Logo (5s press-and-hold opens Admin Portal) */}
            <LogoHoldAdminTrigger
              href="#home"
              holdDurationMs={5000}
              onUnlockAdmin={onNavigateAdmin}
              onNormalClick={() => scrollToSection('home', 'home')}
              className="shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84388]"
            >
              <RsaBrandLogo
                logoText="RSA"
                subtitle="DIGITAL STUDIO"
                customLogoUrl={settings.logoImageUrl}
              />
            </LogoHoldAdminTrigger>

            {/* Center Zone: Clean minimal single-line links */}
            <nav
              aria-label="Primary Navigation"
              className="hidden items-center gap-8 text-[12px] font-medium uppercase tracking-[0.14em] lg:flex"
            >
              {(
                [
                  { label: 'Home', id: 'home', key: 'home' },
                  { label: 'About', id: 'about', key: 'about' },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.key;
                return (
                  <a
                    key={item.key}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(item.id, item.key);
                    }}
                    className={`relative shrink-0 whitespace-nowrap py-1 transition-colors ${
                      isActive ? 'text-white' : 'text-[#8E8E93] hover:text-white'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="navActiveUnderline"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-gradient-to-r from-[#E84388] to-[#F5A623]"
                      />
                    )}
                  </a>
                );
              })}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setServicesDropdownOpen((prev) => !prev)}
                  onBlur={() => window.setTimeout(() => setServicesDropdownOpen(false), 180)}
                  aria-expanded={servicesDropdownOpen}
                  className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap py-1 uppercase tracking-[0.14em] transition-colors ${
                    activeNav === 'services' ? 'text-white' : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  <span>Services</span>
                  <ChevronDown
                    className={`h-3 w-3 opacity-75 transition-transform duration-200 ${
                      servicesDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                  {activeNav === 'services' && (
                    <motion.span
                      layoutId="navActiveUnderline"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-gradient-to-r from-[#E84388] to-[#F5A623]"
                    />
                  )}
                </button>
                <AnimatePresence>
                  {servicesDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                      className="absolute left-0 top-full mt-3 w-60 rounded-2xl border border-white/10 bg-[#1B1B1D]/95 p-2 shadow-2xl backdrop-blur-xl"
                    >
                      {SHOWCASE_SERVICES.map((svc, idx) => (
                        <button
                          key={svc.key}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setServicesDropdownOpen(false);
                            scrollToSection('services', 'services');
                            setSelectedService(resolveServiceItem(svc, idx));
                          }}
                          className="group/item flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium normal-case tracking-normal text-[#F5F5F5] transition-colors hover:bg-white/10"
                        >
                          <span>{svc.title}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#F472B6] transition-transform group-hover/item:translate-x-0.5" />
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {(
                [
                  { label: 'Projects', id: 'portfolio', key: 'projects' },
                  { label: 'Contact', id: 'contact', key: 'contact' },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.key;
                return (
                  <a
                    key={item.key}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(item.id, item.key);
                    }}
                    className={`relative shrink-0 whitespace-nowrap py-1 transition-colors ${
                      isActive ? 'text-white' : 'text-[#8E8E93] hover:text-white'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="navActiveUnderline"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-gradient-to-r from-[#E84388] to-[#F5A623]"
                      />
                    )}
                  </a>
                );
              })}
            </nav>

            {/* Right Zone: Theme Toggle + Minimal uppercase CTA matching reference */}
            <div className="flex shrink-0 items-center gap-3">
              <ThemeToggleButton />
              <button
                type="button"
                onClick={() => scrollToSection('contact', 'contact')}
                className="rsa-cta-highlight group hidden shrink-0 items-center gap-1.5 whitespace-nowrap px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-white sm:inline-flex"
              >
                <span>Book a Meeting</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-white transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white lg:hidden"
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
                aria-label="Mobile Navigation"
                className="border-t border-white/10 bg-[#18181A]/95 px-6 py-4 backdrop-blur-xl lg:hidden"
              >
                <div className="flex flex-col gap-1.5">
                  {[
                    { label: 'Home', id: 'home', key: 'home' as const },
                    { label: 'About', id: 'about', key: 'about' as const },
                    { label: 'Services', id: 'services', key: 'services' as const },
                    { label: 'Projects', id: 'portfolio', key: 'projects' as const },
                    { label: 'Contact', id: 'contact', key: 'contact' as const },
                  ].map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(item.id, item.key);
                      }}
                      className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#A1A1AA] hover:bg-white/10 hover:text-white"
                    >
                      {item.label}
                    </a>
                  ))}
                  <button
                    type="button"
                    onClick={() => scrollToSection('contact', 'contact')}
                    className="rsa-cta-highlight mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-white"
                  >
                    <span>Book a Meeting</span>
                    <ArrowUpRight className="h-4 w-4 text-white" />
                  </button>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Centered Editorial 3-Column Hero Section */}
        <section id="home" className="relative pt-10 pb-14 lg:pt-14 lg:pb-16">
          <div className="mx-auto max-w-[1200px] px-6">
            {/* Centered Massive Editorial Headline with 3D Kinetic Typography */}
            <div className="mx-auto max-w-4xl text-center">
              <h1
                className="font-display font-extrabold"
                style={{
                  fontSize: 'clamp(3.25rem, 7.8vw, 6.2rem)',
                  lineHeight: 0.98,
                  textWrap: 'balance',
                }}
              >
                <span className="block">
                  <KineticLine immediate delay={0.04}>
                    <span className="text-white">Ideas</span>
                  </KineticLine>{' '}
                  <KineticLine immediate delay={0.14}>
                    <span className="font-editorial italic font-normal text-[#7E7E85] text-[1.12em] pr-1">
                      into
                    </span>
                  </KineticLine>
                </span>
                <span className="block mt-1">
                  <KineticChars
                    text="Impact."
                    delay={0.22}
                    stagger={0.048}
                    charClassName="rsa-gradient-text font-editorial italic font-normal text-[1.16em] tracking-[-0.02em] px-[0.01em]"
                  />
                </span>
              </h1>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.48, ease: PREMIUM_EASE }}
                className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-[#A1A1AA] sm:text-base"
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8E8E93]">
                  Crafting
                </span>
                <TypewriterAccent
                  words={[
                    'Bold Brand Identities',
                    'High-Retention Videos',
                    'Full-Stack Web Apps',
                    'Digital Growth Engines',
                  ]}
                  intervalMs={2600}
                />
              </motion.div>
            </div>

            {/* 3-Column Hero Grid: Left Stat Cards | Center 3D Mosaic Sculpture | Right Value Prop & White Pill CTA */}
            <div className="mt-8 grid grid-cols-1 items-center gap-10 lg:mt-4 lg:grid-cols-12 lg:gap-6">
              {/* Left Column: 2 Matte Glass Studio Highlight Cards */}
              <div className="order-2 flex flex-row justify-center gap-4 lg:order-1 lg:col-span-3 lg:flex-col lg:items-start lg:gap-5">
                <Tilt3DCard
                  delay={0.12}
                  maxTilt={10}
                  className="w-full max-w-[190px] rounded-2xl border border-white/10 bg-[#1B1B1D]/75 px-5 py-4 backdrop-blur-md hover:border-white/25"
                >
                  <p className="font-display text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl">
                    <HeroStatCounter value={4} durationMs={520} />
                  </p>
                  <p className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#8E8E93]">
                    Core Services
                  </p>
                </Tilt3DCard>

                <Tilt3DCard
                  delay={0.2}
                  maxTilt={10}
                  className="w-full max-w-[190px] rounded-2xl border border-white/10 bg-[#1B1B1D]/75 px-5 py-4 backdrop-blur-md hover:border-white/25"
                >
                  <p className="font-display text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl">
                    {portfolio.length > 0 ? (
                      <HeroStatCounter value={portfolio.length} durationMs={640} />
                    ) : (
                      <HeroStatCounter value={100} suffix="%" durationMs={680} />
                    )}
                  </p>
                  <p className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#8E8E93]">
                    {portfolio.length > 0 ? 'Published Works' : 'Custom Built'}
                  </p>
                </Tilt3DCard>
              </div>

              {/* Center Column: 3D Low-Poly Mosaic Sculpture */}
              <div className="order-1 lg:order-2 lg:col-span-6">
                <HeroGlassStageVisual customHeroUrl={settings.heroImageUrl} />
              </div>

              {/* Right Column: Concise Copy + Solid White Pill CTA */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16, ease: PREMIUM_EASE }}
                className="order-3 flex flex-col items-center text-center lg:col-span-3 lg:items-start lg:text-left"
              >
                <p className="max-w-[260px] text-sm leading-relaxed text-[#A1A1AA]">
                  We build memorable brands, high-retention videos, and scalable digital products that move your business forward.
                </p>

                <MagneticShimmerButton
                  onClick={() => scrollToSection('contact', 'contact')}
                  className="rsa-btn-white mt-7 inline-flex items-center px-7 py-3 text-xs font-bold uppercase tracking-[0.12em]"
                >
                  <span>Get Started</span>
                </MagneticShimmerButton>
              </motion.div>
            </div>
          </div>
        </section>
      </div>

      {/* Signature Diagonal Tilted Marquee Ribbon */}
      <div className="relative z-10 -mt-2 mb-16 w-full overflow-hidden py-6 lg:mb-20">
        <div
          data-marquee-band="true"
          className="-mx-4 -rotate-2 border-y border-white/10 bg-[#0D0D0E] py-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
        >
          <div className="animate-studio-marquee flex w-max items-center gap-10">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="inline-flex items-center gap-10 whitespace-nowrap text-lg tracking-wide text-[#E4E4E7] sm:text-xl"
              >
                <span
                  className={
                    idx % 3 === 1
                      ? 'font-editorial italic text-[1.22em] tracking-normal text-[#F4F4F5]'
                      : idx % 3 === 2
                      ? 'font-display font-bold uppercase tracking-[0.06em] rsa-word-stroke'
                      : 'font-display font-semibold tracking-tight text-[#F4F4F5]'
                  }
                >
                  {item}
                </span>
                <MarqueeStar />
              </span>
            ))}
          </div>
        </div>
      </div>

      <main>
        {/* Our Services — Editorial Alternating Split Showcase */}
        <section id="services" className="relative overflow-hidden py-12 lg:py-20">
          {/* Subtle ambient glow behind the Services showcase */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-48 h-[280px] w-[min(90vw,520px)] -translate-x-1/2 rounded-full bg-[#E84388]/10 blur-[80px] sm:h-[420px] sm:blur-[140px]"
          />

          <div className="mx-auto max-w-[1160px] px-6">
            <div className="text-center">
              <KineticEyebrow accentColor="#F472B6" centered>
                What We Craft
              </KineticEyebrow>
              <h2
                className="mt-3 font-display font-bold text-white"
                style={{ fontSize: 'clamp(2.4rem, 4.8vw, 3.8rem)', lineHeight: 1.06 }}
              >
                <KineticWords text="Our Services" accentWord="Services" />
              </h2>
            </div>

            <div className="mt-16 space-y-20 lg:mt-20 lg:space-y-28">
              {SHOWCASE_SERVICES.map((card, idx) => {
                const resolvedService = resolveServiceItem(card, idx);
                const isReversed = idx % 2 === 1;
                const displayFeatures =
                  resolvedService.features && resolvedService.features.length > 0
                    ? resolvedService.features.slice(0, 3)
                    : card.fallbackFeatures;

                return (
                  <div
                    key={card.key}
                    className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16"
                  >
                    {/* Copy Side */}
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.12 }}
                      transition={{ duration: 0.5, ease: PREMIUM_EASE }}
                      className={`lg:col-span-5 ${isReversed ? 'lg:order-2' : 'lg:order-1'}`}
                    >
                      <h3 className="font-display text-3xl font-bold text-white sm:text-4xl">
                        <KineticLine delay={0.05}>{card.title}</KineticLine>
                      </h3>
                      <p className="mt-4 text-sm leading-relaxed text-[#8E8E93] sm:text-[15px]">
                        {card.description}
                      </p>

                      <ul className="mt-6 space-y-3">
                        {displayFeatures.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-center gap-3 text-sm text-[#D4D4D8]"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#F472B6]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-8">
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.03, y: -1 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setSelectedService(resolvedService)}
                          className="rsa-action-highlight group inline-flex items-center gap-2.5 px-6 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em]"
                        >
                          <span>Learn More</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#F16A4C] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </motion.button>
                      </div>
                    </motion.div>

                    {/* Dark Illustration Side */}
                    <div
                      className={`lg:col-span-7 ${isReversed ? 'lg:order-1' : 'lg:order-2'}`}
                    >
                      <Tilt3DCard
                        delay={0.08}
                        maxTilt={8}
                        glareColor={
                          isReversed
                            ? 'rgba(245, 166, 35, 0.14)'
                            : 'rgba(232, 67, 136, 0.14)'
                        }
                        onClick={() => setSelectedService(resolvedService)}
                        className="group cursor-pointer overflow-hidden rounded-3xl"
                      >
                        <div
                          data-service-visual="true"
                          style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
                          className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-3xl"
                        >
                          <div
                            className="flex h-full w-full items-center justify-center overflow-hidden"
                            style={{
                              WebkitMaskImage: card.maskStyle,
                              maskImage: card.maskStyle,
                              backfaceVisibility: 'hidden',
                            }}
                          >
                            <img
                              src={card.artwork}
                              alt={card.title}
                              referrerPolicy="no-referrer"
                              className={`h-full w-full object-contain mix-blend-lighten transition-transform duration-500 group-hover:scale-[1.06] ${card.imgClass}`}
                            />
                          </div>
                        </div>
                      </Tilt3DCard>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Full-Width Tinted Studio Stats Strip (Honest Studio Highlights) */}
        <section
          aria-label="Studio Highlights"
          data-stats-strip="true"
          className="mt-16 border-y border-white/10 bg-gradient-to-r from-[#23151B]/90 via-[#1B181A]/90 to-[#221B14]/90 py-12"
        >
          <div className="mx-auto grid max-w-[1160px] grid-cols-2 gap-8 px-6 md:grid-cols-4">
            {studioHighlights.map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: PREMIUM_EASE }}
                className="text-center md:text-left"
              >
                <p className="font-display text-3xl font-bold tracking-tight text-white tabular-nums sm:text-4xl">
                  {stat.value}
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#A1A1AA]">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Verified Client Testimonials */}
        <section id="testimonials" className="relative py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left"
            >
              <div>
                <KineticEyebrow accentColor="#F5A623">
                  Trusted Voices
                </KineticEyebrow>
                <h2
                  className="mt-2 font-display font-bold text-white"
                  style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.35rem)', lineHeight: 1.08 }}
                >
                  <KineticWords text="Client Testimonials" accentWord="Testimonials" />
                </h2>
                <p className="mt-2 text-sm text-[#8E8E93]">
                  Verified feedback from brands and founders we have partnered with.
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setTestimonialModalOpen(true)}
                className="rsa-action-highlight group inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em]"
              >
                <span>Share Feedback</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#F16A4C] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </motion.button>
            </motion.div>

            {testimonials.length === 0 ? (
              <div className="mt-10 rounded-3xl border border-white/10 bg-[#1B1B1D]/70 p-10 text-center">
                <p className="text-base font-semibold text-white">
                  Approved client reviews appear here after team verification.
                </p>
                <p className="mt-1.5 text-sm text-[#8E8E93]">
                  Worked with RSA Digital Studio? Click &ldquo;Share Feedback&rdquo; to share your experience.
                </p>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {testimonials.map((t, idx) => (
                  <Tilt3DCard
                    key={t.id}
                    delay={idx * 0.06}
                    maxTilt={7}
                    glareColor="rgba(232, 67, 136, 0.14)"
                    className="group flex flex-col justify-between rounded-3xl border border-white/10 bg-[#1B1B1D]/80 p-6 transition-colors hover:border-white/25"
                  >
                    <p className="text-sm leading-relaxed text-[#E4E4E7]">&ldquo;{t.feedback}&rdquo;</p>
                    <footer className="mt-6 border-t border-white/10 pt-4">
                      <p className="font-display text-sm font-bold text-white">
                        {t.clientName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#8E8E93]">
                        {[t.company, t.projectCategory].filter(Boolean).join(' · ')}
                      </p>
                    </footer>
                  </Tilt3DCard>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Projects / Portfolio Showcase */}
        <section id="portfolio" className="border-t border-white/[0.06] bg-[#111112] py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              className="flex flex-col items-start gap-6"
            >
              <div>
                <KineticEyebrow accentColor="#F472B6">
                  Selected Work
                </KineticEyebrow>
                <h2
                  className="mt-2 font-display font-bold text-white"
                  style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.35rem)', lineHeight: 1.08 }}
                >
                  <KineticWords text="Projects & Case Studies" accentWord="Studies" />
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Filter projects by category"
                className="flex w-full flex-wrap items-center justify-start gap-1.5 rounded-2xl border border-white/10 bg-[#1B1B1D] p-1.5 sm:w-auto lg:inline-flex lg:flex-nowrap"
              >
                {PORTFOLIO_CATEGORIES.map((category) => {
                  const active = activeCategory === category.value;
                  return (
                    <motion.button
                      key={category.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-portfolio-active-btn={active ? 'true' : undefined}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setActiveCategory(category.value)}
                      className={`relative inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-4 py-2 text-center text-xs font-medium leading-none transition-colors ${
                        active ? 'text-[#111111]' : 'text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="portfolioFilterHighlight"
                          data-portfolio-active="true"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-white"
                        />
                      )}
                      <span className="relative z-10">{category.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            {filteredPortfolio.length === 0 ? (
              <div className="mt-10 rounded-3xl border border-white/10 bg-[#1B1B1D]/70 p-12 text-center">
                <p className="text-base font-medium text-[#A1A1AA]">
                  No published projects in {activeCategory} yet.
                </p>
              </div>
            ) : (
              <motion.div
                layout
                className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
              >
                {filteredPortfolio.map((project, idx) => (
                  <Tilt3DCard
                    key={project.id}
                    delay={(idx % 3) * 0.06}
                    maxTilt={8}
                    glareColor="rgba(232, 67, 136, 0.14)"
                    className="group flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#1B1B1D]/85 transition-colors hover:border-white/25"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProject(project)}
                      aria-label={`View ${project.title} details`}
                      style={{ transform: 'translateZ(20px)' }}
                      className="relative block aspect-[16/10] w-full overflow-hidden bg-[#141414] text-left"
                    >
                      <SafeMediaImage
                        src={project.thumbnail}
                        alt={project.title}
                        fallbackTitle={project.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      {project.videoUrl && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#141414]/85 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                          <Play className="h-3 w-3 fill-[#F472B6] text-[#F472B6]" />
                          <span>Video Preview</span>
                        </span>
                      )}
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-[#8E8E93]">
                          <span className="text-[#F472B6]">{project.category}</span>
                          {project.completionDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{project.completionDate}</span>
                            </>
                          )}
                          {project.isFeatured && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#F5A623]">Featured</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-2 font-display text-xl font-bold text-white">
                          {project.title}
                        </h3>
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#A1A1AA]">
                          {project.description}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                        <span className="truncate text-xs text-[#8E8E93]">
                          {project.tools.slice(0, 3).join(' · ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedProject(project)}
                          className="rsa-action-highlight inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider"
                        >
                          <span>Preview</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#F16A4C] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </button>
                      </div>
                    </div>
                  </Tilt3DCard>
                ))}
              </motion.div>
            )}
          </div>
        </section>

        {/* About & Interactive Studio Pillars */}
        <section id="about" className="border-t border-white/[0.06] bg-[#141414] py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <Tilt3DCard
                  maxTilt={7}
                  glareColor="rgba(245, 166, 35, 0.14)"
                  className="group relative h-full min-h-[300px] overflow-hidden rounded-3xl border border-white/10 bg-[#1B1B1D] shadow-[0_24px_54px_-16px_rgba(0,0,0,0.65)]"
                >
                  <SafeMediaImage
                    src={settings.aboutImageUrl}
                    alt="RSA Digital Studio creative workspace"
                    fallbackTitle="RSA Digital Studio"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </Tilt3DCard>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: 0.08, ease: PREMIUM_EASE }}
                className="flex flex-col justify-center lg:col-span-7"
              >
                <KineticEyebrow accentColor="#F5A623">
                  About RSA Studio
                </KineticEyebrow>
                <h2
                  className="mt-2 font-display font-bold text-white"
                  style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)', lineHeight: 1.1 }}
                >
                  <KineticWords
                    text="Your creative partner for bold craft & sustainable digital growth"
                    accentWord="bold"
                  />
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#A1A1AA]">
                  {preferEnglish(
                    settings.aboutIntro,
                    'RSA Digital Studio is a multidisciplinary creative and software engineering agency. We partner with ambitious founders, growing brands, and enterprises to craft distinctive identities, modern motion content, and scalable web applications.'
                  )}
                </p>

                <InteractiveAboutShowcase
                  settings={{
                    ...settings,
                    aboutMission: preferEnglish(
                      settings.aboutMission,
                      'We combine brand storytelling, performance marketing, and full-stack software engineering to deliver measurable digital growth for every partner.'
                    ),
                    aboutVision: preferEnglish(
                      settings.aboutVision,
                      'To become a trusted creative technology studio where refined design and durable business results meet.'
                    ),
                    aboutValues:
                      settings.aboutValues &&
                      settings.aboutValues.length > 0 &&
                      !settings.aboutValues.some((v) => HAS_BENGALI.test(v))
                        ? settings.aboutValues
                        : [
                            'Crafted Visual Clarity',
                            'Transparent Collaboration',
                            'Data-Backed Execution',
                            'Long-Term Growth Support',
                          ],
                    aboutPhilosophy: preferEnglish(
                      settings.aboutPhilosophy,
                      'Every pixel, frame, and line of code serves a clear business objective. We pair creative direction with disciplined engineering so your brand scales with confidence.'
                    ),
                  }}
                />
              </motion.div>
            </div>
          </div>
        </section>

        {/* Interactive 4-Step Workflow Pipeline */}
        <section
          id="process"
          className="relative overflow-hidden border-t border-white/[0.06] bg-[#111112] py-20 lg:py-24"
        >
          <div className="mx-auto max-w-[1200px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              className="max-w-2xl"
            >
              <KineticEyebrow accentColor="#F472B6">
                Our Workflow
              </KineticEyebrow>
              <h2
                className="mt-2 font-display font-bold text-white"
                style={{ fontSize: 'clamp(2rem, 3.9vw, 3.1rem)', lineHeight: 1.08 }}
              >
                <KineticWords
                  text="Four steps from first idea to live impact"
                  accentWord="impact"
                />
              </h2>
            </motion.div>

            <InteractiveProcessPipeline />
          </div>
        </section>

        {/* Studio Team */}
        <section id="team" className="border-t border-white/[0.06] bg-[#141414] py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              className="max-w-2xl"
            >
              <KineticEyebrow accentColor="#F5A623">
                Studio Team
              </KineticEyebrow>
              <h2
                className="mt-2 font-display font-bold text-white"
                style={{ fontSize: 'clamp(2rem, 3.9vw, 3.1rem)', lineHeight: 1.08 }}
              >
                <KineticWords
                  text="Meet the specialists behind every launch"
                  accentWord="launch"
                />
              </h2>
              <p className="mt-3 text-base text-[#8E8E93]">
                Every campaign, visual identity, video edit, and software build is led directly by our
                in-house creative and engineering team.
              </p>
            </motion.div>

            {team.length === 0 ? (
              <div className="mt-10 rounded-3xl border border-white/10 bg-[#1B1B1D]/70 p-10 text-center">
                <p className="text-sm font-medium text-[#A1A1AA]">
                  Team profiles added in the Admin Portal appear here automatically.
                </p>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {team.map((member, index) => (
                  <Tilt3DCard
                    key={member.id}
                    delay={(index % 4) * 0.06}
                    maxTilt={10}
                    glareColor="rgba(232, 67, 136, 0.14)"
                    className="group flex flex-col justify-between rounded-3xl border border-white/10 bg-[#1B1B1D]/80 p-6 transition-colors hover:border-white/25"
                  >
                    <div>
                      <div style={{ transform: 'translateZ(28px)' }}>
                        <TeamAvatarVisual member={member} />
                      </div>
                      <h3 className="mt-5 font-display text-lg font-bold text-white">
                        {member.name}
                      </h3>
                      <p className="mt-0.5 text-sm font-medium text-[#F472B6]">{member.designation}</p>
                      <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA]">{member.bio}</p>
                    </div>

                    <div className="mt-5 border-t border-white/10 pt-4">
                      {member.skills.length > 0 && (
                        <p className="text-xs leading-relaxed text-[#8E8E93]">
                          {member.skills.join(' · ')}
                        </p>
                      )}
                      {(member.socialLinks?.linkedin || member.socialLinks?.website) && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {member.socialLinks?.linkedin && (
                            <a
                              href={member.socialLinks.linkedin}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${member.name} LinkedIn`}
                              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:border-[#0A66C2] hover:text-[#60A5FA]"
                            >
                              <Linkedin className="h-3 w-3" />
                              <span>LinkedIn</span>
                            </a>
                          )}
                          {member.socialLinks?.website && (
                            <a
                              href={member.socialLinks.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${member.name} Portfolio`}
                              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:border-[#E84388] hover:text-[#F472B6]"
                            >
                              <Globe className="h-3 w-3" />
                              <span>Portfolio</span>
                            </a>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedMember(member)}
                        className="rsa-action-highlight mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider"
                      >
                        <span>View Profile</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#F16A4C]" />
                      </button>
                    </div>
                  </Tilt3DCard>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Contact, Quick Callback & Meeting Booking */}
        <section
          id="contact"
          className="relative overflow-hidden border-t border-white/[0.06] bg-[#111112] py-20 lg:py-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-[#E84388]/15 blur-[130px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-[#F5A623]/12 blur-[130px]"
          />

          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.45, ease: PREMIUM_EASE }}
                className="lg:col-span-5"
              >
                <KineticEyebrow accentColor="#F472B6">
                  Book a Meeting
                </KineticEyebrow>
                <h2
                  className="mt-2 font-display font-bold text-white"
                  style={{ fontSize: 'clamp(2.1rem, 4vw, 3.2rem)', lineHeight: 1.08 }}
                >
                  <KineticWords
                    text="Let's build something remarkable together."
                    accentWord="remarkable"
                  />
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
                  Share your project goals and preferred schedule. Every meeting request is reviewed by our
                  studio lead to confirm your Google Meet link and scope.
                </p>

                <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8E8E93]">
                    Direct Channels
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <motion.a
                      whileHover={{ y: -2, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      href={`https://wa.me/${whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#1B1B1D] px-4 py-2 text-xs font-medium text-white transition-colors hover:border-[#F472B6]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[#F472B6]" />
                      <span>WhatsApp · {displayWhatsapp}</span>
                    </motion.a>
                    <motion.a
                      whileHover={{ y: -2, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      href={`mailto:${displayEmail}`}
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#1B1B1D] px-4 py-2 text-xs font-medium text-white transition-colors hover:border-white/40"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      <span>{displayEmail}</span>
                    </motion.a>
                    <motion.a
                      whileHover={{ y: -2, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      href={facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#1B1B1D] px-4 py-2 text-xs font-medium text-white transition-colors hover:border-[#F5A623]"
                    >
                      <Send className="h-3.5 w-3.5 text-[#F5A623]" />
                      <span>Facebook</span>
                    </motion.a>
                  </div>
                </div>

                {/* Quick Visitor Callback Card */}
                <div className="mt-8 rounded-2xl border border-white/10 bg-[#1B1B1D]/80 p-5 backdrop-blur-md">
                  <p className="text-sm font-semibold text-white">Quick Callback Request</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#8E8E93]">
                    Leave your name, Gmail, and phone number and our team will call you back.
                  </p>
                  <form onSubmit={handleQuickCallbackSubmit} className="mt-4 space-y-2.5">
                    {cbError && (
                      <div className="rounded-xl border border-[#E84388]/40 bg-[#E84388]/15 px-3 py-2 text-xs text-white">
                        {cbError}
                      </div>
                    )}
                    {cbSuccess && (
                      <div className="rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/15 px-3 py-2 text-xs text-white">
                        {cbSuccess}
                      </div>
                    )}
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={cbName}
                      onChange={(e) => setCbName(e.target.value)}
                      placeholder="Your Name *"
                      className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2 text-xs text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="email"
                        value={cbEmail}
                        onChange={(e) => setCbEmail(e.target.value)}
                        placeholder="Gmail / Email (Optional)"
                        className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2 text-xs text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                      />
                      <input
                        type="tel"
                        required
                        minLength={5}
                        value={cbPhone}
                        onChange={(e) => setCbPhone(e.target.value)}
                        placeholder="Phone / WhatsApp *"
                        className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2 text-xs text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={cbNotes}
                        onChange={(e) => setCbNotes(e.target.value)}
                        placeholder="Topic or brief note (Optional)"
                        className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2 text-xs text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                      />
                      <MagneticShimmerButton
                        type="submit"
                        disabled={cbSending}
                        className="rsa-btn-white shrink-0 px-4 py-2 text-xs font-semibold disabled:opacity-60"
                      >
                        {cbSending ? <Spinner size="xs" label="Sending..." /> : 'Call Me'}
                      </MagneticShimmerButton>
                    </div>
                  </form>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.5, ease: PREMIUM_EASE }}
                className="lg:col-span-7"
              >
                <div className="rounded-[28px] bg-gradient-to-br from-[#E84388]/40 via-white/10 to-[#F5A623]/35 p-[1px] shadow-[0_24px_70px_-15px_rgba(0,0,0,0.65)]">
                  <div className="rounded-[27px] bg-[#18181A]/95 p-6 backdrop-blur-xl sm:p-8">
                    {inquiryResult ? (
                      <div className="py-10 text-center">
                        <CheckCircle2 className="mx-auto h-12 w-12 text-[#F5A623]" />
                        <h3 className="mt-4 font-display text-2xl font-bold text-white">
                          Meeting Request Received
                        </h3>
                        <p className="mt-2 font-mono text-sm text-[#F472B6] tabular-nums">
                          Reference Code: {inquiryResult.inquiryCode}
                        </p>
                        <p className="mx-auto mt-3 max-w-md text-sm text-[#A1A1AA]">
                          {inquiryResult.message}
                        </p>
                        <button
                          type="button"
                          onClick={() => setInquiryResult(null)}
                          className="rsa-btn-white mt-6 px-6 py-2.5 text-sm font-semibold"
                        >
                          Submit Another Inquiry
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleInquirySubmit} className="space-y-4">
                        {inquiryError && (
                          <div className="rounded-xl border border-[#E84388]/40 bg-[#E84388]/15 px-4 py-3 text-sm text-white">
                            {inquiryError}
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="inq-name"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              Full Name *
                            </label>
                            <input
                              id="inq-name"
                              type="text"
                              required
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="Your full name"
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="inq-email"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              Email Address *
                            </label>
                            <input
                              id="inq-email"
                              type="email"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="name@company.com"
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="inq-whatsapp"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              WhatsApp / Phone Number *
                            </label>
                            <input
                              id="inq-whatsapp"
                              type="tel"
                              required
                              minLength={5}
                              value={whatsapp}
                              onChange={(e) => setWhatsapp(e.target.value)}
                              placeholder="+880 1XXX-XXXXXX"
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="inq-company"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              Company / Brand (Optional)
                            </label>
                            <input
                              id="inq-company"
                              type="text"
                              value={companyName}
                              onChange={(e) => setCompanyName(e.target.value)}
                              placeholder="Your brand or organization"
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="inq-service"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              Service Needed *
                            </label>
                            <select
                              id="inq-service"
                              value={requiredService}
                              onChange={(e) => setRequiredService(e.target.value)}
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#E84388] focus:outline-none"
                            >
                              {SHOWCASE_SERVICES.map((svc) => (
                                <option key={svc.key} value={svc.title}>
                                  {svc.title}
                                </option>
                              ))}
                              {services
                                .filter(
                                  (s) =>
                                    !SHOWCASE_SERVICES.some(
                                      (sc) => sc.title.toLowerCase() === s.title.toLowerCase()
                                    )
                                )
                                .map((s) => (
                                  <option key={s.id} value={s.title}>
                                    {s.title}
                                  </option>
                                ))}
                              <option value="Branding & Identity">Branding &amp; Identity</option>
                              <option value="Multi-Service Retainer">Multi-Service Retainer</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="inq-contact-method"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              Preferred Channel *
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
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#E84388] focus:outline-none"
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
                            className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                          >
                            Project Details *
                          </label>
                          <textarea
                            id="inq-description"
                            required
                            minLength={3}
                            rows={4}
                            value={projectDescription}
                            onChange={(e) => setProjectDescription(e.target.value)}
                            placeholder="Tell us about your project goals, deliverables, and timeline..."
                            className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="inq-date"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              Preferred Meeting Date
                            </label>
                            <input
                              id="inq-date"
                              type="date"
                              value={preferredDate}
                              onChange={(e) => setPreferredDate(e.target.value)}
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#E84388] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="inq-time"
                              className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                            >
                              Preferred Meeting Time
                            </label>
                            <input
                              id="inq-time"
                              type="time"
                              value={preferredTime}
                              onChange={(e) => setPreferredTime(e.target.value)}
                              className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#E84388] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="inq-notes"
                            className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                          >
                            Additional Notes
                          </label>
                          <input
                            id="inq-notes"
                            type="text"
                            value={additionalNotes}
                            onChange={(e) => setAdditionalNotes(e.target.value)}
                            placeholder="Reference links or timezone details"
                            className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                          />
                        </div>

                        <div className="pt-2">
                          <MagneticShimmerButton
                            type="submit"
                            disabled={submittingInquiry}
                            className="rsa-btn-white inline-flex w-full items-center justify-center px-6 py-3.5 text-sm font-semibold disabled:opacity-60"
                          >
                            {submittingInquiry ? (
                              <Spinner size="xs" label="Submitting Request..." />
                            ) : (
                              <>
                                <span>Send Project Inquiry &amp; Book Meeting</span>
                                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                              </>
                            )}
                          </MagneticShimmerButton>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#0D0D0E] text-[#F5F5F5]">
        <div className="mx-auto max-w-[1200px] px-6 py-14">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <LogoHoldAdminTrigger
                href="#home"
                holdDurationMs={5000}
                onUnlockAdmin={onNavigateAdmin}
                onNormalClick={() => scrollToSection('home', 'home')}
                className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84388]"
              >
                <RsaBrandLogo
                  logoText="RSA"
                  subtitle="DIGITAL STUDIO"
                  customLogoUrl={settings.logoImageUrl}
                />
              </LogoHoldAdminTrigger>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#8E8E93]">
                {preferEnglish(
                  settings.footerDescription,
                  'A modern creative and full-stack engineering studio dedicated to brand authority, high-converting digital campaigns, and custom web software.'
                )}
              </p>
              <p className="mt-4 text-xs text-[#5E5E62]">
                {preferEnglish(settings.locationText, 'Dhaka · Serving Clients Worldwide')}
              </p>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-white">Navigation</p>
              <ul className="mt-3 space-y-2 text-sm text-[#8E8E93]">
                <li>
                  <a href="#home" className="hover:text-white">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-white">
                    About
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-white">
                    Services
                  </a>
                </li>
                <li>
                  <a href="#portfolio" className="hover:text-white">
                    Projects
                  </a>
                </li>
                <li>
                  <a href="#team" className="hover:text-white">
                    Team
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-white">Services</p>
              <ul className="mt-3 space-y-2 text-sm text-[#8E8E93]">
                {SHOWCASE_SERVICES.map((svc) => (
                  <li key={svc.key}>
                    <a href="#services" className="hover:text-white">
                      {svc.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-white">Connect</p>
              <ul className="mt-3 space-y-2 text-sm text-[#8E8E93]">
                <li>
                  <a href={`mailto:${displayEmail}`} className="break-all hover:text-white">
                    {displayEmail}
                  </a>
                </li>
                <li>
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white"
                  >
                    WhatsApp · {displayWhatsapp}
                  </a>
                </li>
                <li>
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Facebook</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
                {Object.entries(settings.socialLinks || {})
                  .filter(([name, url]) => name !== 'facebook' && Boolean(url))
                  .map(([name, url]) => (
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
                  ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-6 sm:flex-row sm:items-center">
            <p className="text-xs text-[#8E8E93]">
              {preferEnglish(settings.copyrightText, '© 2026 RSA Digital Studio. All rights reserved.')}
            </p>
            <p className="text-xs text-[#5E5E62]">Design • Strategy • Technology</p>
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
