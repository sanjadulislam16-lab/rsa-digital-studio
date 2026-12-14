import React from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Mail,
  Menu,
  MessageCircle,
  Play,
  Send,
  Sparkles,
  X,
  Zap,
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
  Floating3DSphere,
  MagneticShimmerButton,
  PREMIUM_EASE,
  Tilt3DCard,
} from './Motion3DPrimitives';
import { Spinner } from '../common/LoadingSpinner';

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
  arrowBg: string;
  arrowText: string;
  matchTokens: string[];
  fallbackFeatures: string[];
  fallbackTagline: string;
}

const SHOWCASE_SERVICES: ShowcaseServiceCard[] = [
  {
    key: 'marketing',
    title: 'Digital Marketing',
    description: 'Grow your online presence with data-driven strategies.',
    artwork: SERVICE_3D_ARTWORKS.marketing,
    arrowBg: 'bg-[#5C9688]/15 group-hover:bg-[#5C9688]',
    arrowText: 'text-[#3B6B5F] group-hover:text-[#FAF8F3]',
    matchTokens: ['marketing', 'মার্কেটিং'],
    fallbackTagline: 'Performance Campaigns & Conversion Funnels',
    fallbackFeatures: [
      'Meta & Google Ads Management',
      'Audience & Funnel Architecture',
      'Social Content Calendar',
      'Monthly ROI & Growth Reporting',
    ],
  },
  {
    key: 'graphics',
    title: 'Graphics Design',
    description: 'Create stunning visuals that leave a lasting impression.',
    artwork: SERVICE_3D_ARTWORKS.graphics,
    arrowBg: 'bg-[#D6522C]/15 group-hover:bg-[#D6522C]',
    arrowText: 'text-[#B83D1B] group-hover:text-[#FAF8F3]',
    matchTokens: ['graphics', 'graphic', 'design', 'গ্রাফিক্স'],
    fallbackTagline: 'Brand Identity, UI Visuals & Print Craft',
    fallbackFeatures: [
      'Logo & Complete Brand Guidelines',
      'Social Media & Ad Creatives',
      'Packaging & Print Layouts',
      'Production Vector Source Files',
    ],
  },
  {
    key: 'video',
    title: 'Video Editing',
    description: 'Turn ideas into engaging visual stories.',
    artwork: SERVICE_3D_ARTWORKS.video,
    arrowBg: 'bg-[#111111]/10 group-hover:bg-[#111111]',
    arrowText: 'text-[#111111] group-hover:text-[#FAF8F3]',
    matchTokens: ['video', 'motion', 'ভিডিও', 'মোশন'],
    fallbackTagline: 'Commercial Reels, Motion Graphics & Sound',
    fallbackFeatures: [
      'High-Retention Reels & Shorts',
      '2D Motion Graphics & Logo Reveals',
      'Color Grading & Sound Design',
      'Multi-Platform Master Exports',
    ],
  },
  {
    key: 'fullstack',
    title: 'Full Stack Development',
    description: 'Build powerful, scalable and modern web solutions.',
    artwork: SERVICE_3D_ARTWORKS.fullstack,
    arrowBg: 'bg-[#A6A290]/25 group-hover:bg-[#6E6F6B]',
    arrowText: 'text-[#4E4F4B] group-hover:text-[#FAF8F3]',
    matchTokens: ['web', 'full stack', 'fullstack', 'development', 'ওয়েব'],
    fallbackTagline: 'React, Node.js, APIs & Custom Admin Portals',
    fallbackFeatures: [
      'Custom Web Apps & Landing Pages',
      'Admin Dashboards & Database Sync',
      'Secure Authentication & REST APIs',
      'Speed, SEO & Cloud Deployment',
    ],
  },
];

const PORTFOLIO_CATEGORIES = [
  { value: 'All Projects', label: 'All Projects' },
  { value: 'Digital Marketing', label: 'Digital Marketing' },
  { value: 'Graphics Design', label: 'Graphics Design' },
  { value: 'Video Editing', label: 'Video Editing' },
  { value: 'Motion Graphics', label: 'Motion Graphics' },
  { value: 'Web Development', label: 'Web Development' },
  { value: 'Branding', label: 'Branding' },
] as const;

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
    if (matched) {
      return matched;
    }
    return {
      id: 900 + idx,
      slug: card.key,
      title: card.title,
      tagline: card.fallbackTagline,
      description: card.description,
      features: card.fallbackFeatures,
      accentColor: '#5C9688',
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
  const orbSlowY = useTransform(heroScrollProgress, [0, 1], [0, 75]);
  const orbFastY = useTransform(heroScrollProgress, [0, 1], [0, -60]);

  return (
    <div className="min-h-screen bg-[#111111] text-[#F2EFE9]">
      <ScrollProgressBar />

      {/* Top Retro Studio Hero Wrapper (Navbar + Hero Canvas) */}
      <div
        ref={heroSectionRef}
        className="relative overflow-hidden bg-gradient-to-br from-[#111111] via-[#181715] to-[#1D1C19]"
      >
        {/* Scroll-linked parallax ambient 3D spheres & glow orbs */}
        <motion.div
          aria-hidden="true"
          style={{ y: orbSlowY }}
          className="pointer-events-none absolute -left-28 top-12 h-80 w-80 rounded-full bg-[#5C9688]/22 blur-[110px]"
        />
        <motion.div
          aria-hidden="true"
          style={{ y: orbFastY }}
          className="pointer-events-none absolute right-0 top-0 h-96 w-96 rounded-full bg-[#D6522C]/18 blur-[120px]"
        />
        <motion.div style={{ y: orbSlowY }} className="pointer-events-none">
          <Floating3DSphere
            className="absolute -bottom-12 -left-12 h-36 w-36 opacity-80"
            gradient="from-[#A6A290] via-[#6E6F6B] to-[#181715]"
            duration={8}
            amplitude={10}
          />
        </motion.div>

        {/* Sticky 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-40 border-b border-[#A6A290]/15 bg-[#111111]/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-3.5">
            {/* Left Zone: RSA DIGITAL STUDIO Brand Logo (5s press-and-hold opens Admin Portal) */}
            <LogoHoldAdminTrigger
              href="#home"
              holdDurationMs={5000}
              onUnlockAdmin={onNavigateAdmin}
              onNormalClick={() => scrollToSection('home', 'home')}
              className="shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C9688]"
            >
              <RsaBrandLogo
                logoText="RSA"
                subtitle="DIGITAL STUDIO"
                customLogoUrl={settings.logoImageUrl}
              />
            </LogoHoldAdminTrigger>

            {/* Center Zone: Spring-gliding navigation pills */}
            <nav
              aria-label="Primary Navigation"
              className="hidden items-center gap-1.5 text-sm font-medium lg:flex"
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
                    className={`relative shrink-0 whitespace-nowrap rounded-full px-5 py-2 transition-colors ${
                      isActive ? 'text-[#FAF8F3]' : 'text-[#C2BEB0] hover:text-[#F2EFE9]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="navActivePill"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-full border border-white/15 bg-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </a>
                );
              })}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setServicesDropdownOpen((prev) => !prev)}
                  onBlur={() => window.setTimeout(() => setServicesDropdownOpen(false), 180)}
                  aria-expanded={servicesDropdownOpen}
                    className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-4 py-2 transition-colors ${
                    activeNav === 'services' ? 'text-[#FAF8F3]' : 'text-[#C2BEB0] hover:text-[#F2EFE9]'
                  }`}
                >
                  {activeNav === 'services' && (
                    <motion.span
                      layoutId="navActivePill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-[#A6A290]/25 bg-[#F2EFE9]/[0.09] shadow-[inset_0_1px_0_rgba(242,239,233,0.14)]"
                    />
                  )}
                  <span className="relative z-10">Services</span>
                  <ChevronDown
                    className={`relative z-10 h-3.5 w-3.5 opacity-75 transition-transform duration-200 ${
                      servicesDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {servicesDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                      className="absolute left-0 top-full mt-2 w-60 rounded-2xl border border-[#A6A290]/25 bg-[#181715]/95 p-2 shadow-2xl backdrop-blur-xl"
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
                          className="group/item flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-[#F2EFE9] transition-colors hover:bg-[#F2EFE9]/10 hover:text-[#FAF8F3]"
                        >
                          <span>{svc.title}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#7DB3A6] transition-transform group-hover/item:translate-x-0.5" />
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
                    className={`relative shrink-0 whitespace-nowrap rounded-full px-4 py-2 transition-colors ${
                      isActive ? 'text-[#FAF8F3]' : 'text-[#C2BEB0] hover:text-[#F2EFE9]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="navActivePill"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-full border border-[#A6A290]/25 bg-[#F2EFE9]/[0.09] shadow-[inset_0_1px_0_rgba(242,239,233,0.14)]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </a>
                );
              })}
            </nav>

            {/* Right Zone: Sculpted 3D Gem Book a Meeting CTA */}
            <div className="flex shrink-0 items-center gap-3">
              <MagneticShimmerButton
                onClick={() => scrollToSection('contact', 'contact')}
                className="rsa-cta-gradient hidden shrink-0 items-center whitespace-nowrap px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] sm:inline-flex"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-[8px_3px_8px_3px] bg-[#FAF8F3]/18 shadow-[inset_0_1px_0_rgba(250,248,243,0.45)]">
                  <Calendar className="h-3.5 w-3.5" />
                </span>
                <span>Book a Meeting</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </MagneticShimmerButton>
              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#A6A290]/25 bg-[#F2EFE9]/[0.04] text-[#F2EFE9] lg:hidden"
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
                className="border-t border-[#A6A290]/15 bg-[#181715]/95 px-6 py-4 backdrop-blur-xl lg:hidden"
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
                      className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#C2BEB0] hover:bg-[#F2EFE9]/10 hover:text-[#FAF8F3]"
                    >
                      {item.label}
                    </a>
                  ))}
                  <button
                    type="button"
                    onClick={() => scrollToSection('contact', 'contact')}
                    className="rsa-cta-gradient mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>Book a Meeting</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Hero Section */}
        <section id="home" className="relative">
          <div className="mx-auto max-w-[1280px] px-6 pb-16 pt-12 lg:pb-20 lg:pt-16">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
              {/* Left Copy & Staggered Animated CTAs */}
              <div className="flex flex-col items-start lg:col-span-6">
                <motion.span
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.45, ease: PREMIUM_EASE }}
                  className="inline-flex items-center gap-2 rounded-full border border-[#5C9688]/45 bg-[#F2EFE9]/[0.05] px-4 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-[#F2EFE9] shadow-[0_0_20px_rgba(92,150,136,0.18)] backdrop-blur-sm"
                >
                  <motion.span
                    animate={{ rotate: [0, 15, -10, 0], scale: [1, 1.15, 1] }}
                    transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E8704D]" />
                  </motion.span>
                  <span>CREATIVE DIGITAL AGENCY</span>
                </motion.span>

                <motion.h1
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.08, ease: PREMIUM_EASE }}
                  className="mt-6 font-display font-bold tracking-tight text-[#FAF8F3]"
                  style={{
                    fontSize: 'clamp(2.85rem, 5.2vw, 4.6rem)',
                    lineHeight: 1.05,
                    textWrap: 'balance',
                  }}
                >
                  <span className="block">Ideas into</span>
                  <span className="rsa-gradient-text block pb-1 drop-shadow-[0_12px_36px_rgba(214,82,44,0.34)]">
                    Impact.
                  </span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.16, ease: PREMIUM_EASE }}
                  className="mt-5 max-w-[500px] text-base leading-relaxed text-[#C2BEB0] sm:text-[17px]"
                >
                  We build brands, create experiences, and grow businesses through creative digital
                  solutions.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.24, ease: PREMIUM_EASE }}
                  className="mt-8 flex flex-wrap items-center gap-4"
                >
                  <MagneticShimmerButton
                    onClick={() => scrollToSection('services', 'services')}
                    className="rsa-cta-gradient inline-flex shrink-0 items-center whitespace-nowrap px-7 py-3.5 text-sm font-semibold text-[#FAF8F3]"
                  >
                    <span>Explore Our Services</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </MagneticShimmerButton>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.98, y: 3 }}
                    onClick={() => scrollToSection('contact', 'contact')}
                    className="rsa-btn-3d-glass inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap px-7 py-3.5 text-sm font-semibold text-[#F2EFE9]"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F2EFE9]/10">
                      <Play className="h-3 w-3 fill-[#7DB3A6] text-[#7DB3A6]" />
                    </span>
                    <span>Let&apos;s Talk</span>
                  </motion.button>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.34 }}
                  className="mt-8 flex items-center gap-2.5 text-sm font-medium text-[#A6A290]"
                >
                  <Zap className="h-4 w-4 fill-[#D6522C] text-[#D6522C]" />
                  <span>Design</span>
                  <span aria-hidden="true" className="text-[#A6A290]/50">
                    •
                  </span>
                  <span>Strategy</span>
                  <span aria-hidden="true" className="text-[#A6A290]/50">
                    •
                  </span>
                  <span>Technology</span>
                </motion.div>
              </div>

              {/* Right 3D Glassmorphic Showcase */}
              <div className="lg:col-span-6">
                <HeroGlassStageVisual customHeroUrl={settings.heroImageUrl} />
              </div>
            </div>
          </div>
        </section>
      </div>

      <main>
        {/* Lower Section: OUR SERVICES / What We Do (Warm Vintage Cream Background) */}
        <section
          id="services"
          className="relative bg-gradient-to-b from-[#F2EFE9] via-[#FAF8F3] to-[#F2EFE9] py-16 text-[#111111] lg:py-20"
        >
          <div className="mx-auto max-w-[1280px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.5, ease: PREMIUM_EASE }}
              className="mx-auto max-w-2xl text-center"
            >
              <span className="inline-flex items-center rounded-full bg-[#111111] px-4 py-1.5 text-[11px] font-bold tracking-[0.16em] text-[#F2EFE9]">
                OUR SERVICES
              </span>
              <h2
                className="mt-4 font-display font-bold tracking-tight text-[#111111]"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', lineHeight: 1.12 }}
              >
                What We <span className="rsa-gradient-text">Do</span>
              </h2>
              <p className="mt-3 text-base text-[#4E4F4B]">
                Comprehensive digital solutions to grow your brand in the digital world.
              </p>
            </motion.div>

            {/* 4 Minimalist White/Cream 3D Tilt Service Cards */}
            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {SHOWCASE_SERVICES.map((card, idx) => {
                const resolvedService = resolveServiceItem(card, idx);
                const glareColors: Record<ShowcaseServiceCard['key'], string> = {
                  marketing: 'rgba(92, 150, 136, 0.16)',
                  graphics: 'rgba(214, 82, 44, 0.16)',
                  video: 'rgba(17, 17, 17, 0.12)',
                  fullstack: 'rgba(166, 162, 144, 0.18)',
                };
                return (
                  <Tilt3DCard
                    key={card.key}
                    delay={idx * 0.08}
                    maxTilt={11}
                    glareColor={glareColors[card.key]}
                    onClick={() => setSelectedService(resolvedService)}
                    className="group flex cursor-pointer flex-col justify-between rounded-[26px] border border-[#A6A290]/35 bg-white p-6 shadow-[0_18px_42px_-16px_rgba(17,17,17,0.12)] transition-shadow hover:border-[#5C9688] hover:shadow-[0_28px_56px_-14px_rgba(92,150,136,0.22)]"
                  >
                    <div>
                      <motion.div
                        style={{ transform: 'translateZ(36px)' }}
                        animate={{ y: [-3, 3, -3] }}
                        transition={{
                          duration: 4.5 + idx * 0.4,
                          delay: idx * 0.25,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl bg-white"
                      >
                        <img
                          src={card.artwork}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105 group-active:scale-105"
                        />
                      </motion.div>

                      <h3
                        style={{ transform: 'translateZ(20px)' }}
                        className="mt-4 font-display text-lg font-bold tracking-tight text-[#111111]"
                      >
                        {card.title}
                      </h3>
                      <p
                        style={{ transform: 'translateZ(12px)' }}
                        className="mt-1.5 text-sm leading-relaxed text-[#4E4F4B]"
                      >
                        {card.description}
                      </p>
                    </div>

                    <div style={{ transform: 'translateZ(24px)' }} className="mt-5 flex justify-end">
                      <button
                        type="button"
                        aria-label={`Explore ${card.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedService(resolvedService);
                        }}
                        className={`flex h-9 w-9 items-center justify-center rounded-full transition-all group-hover:scale-110 group-active:scale-110 ${card.arrowBg} ${card.arrowText}`}
                      >
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-active:translate-x-0.5" />
                      </button>
                    </div>
                  </Tilt3DCard>
                );
              })}
            </div>
          </div>
        </section>

        {/* About & Interactive Studio Pillars (Warm Parchment Canvas) */}
        <section id="about" className="border-t border-[#A6A290]/35 bg-[#FAF8F3] py-20 text-[#111111]">
          <div className="mx-auto max-w-[1280px] px-6">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <Tilt3DCard
                  maxTilt={7}
                  glareColor="rgba(92, 150, 136, 0.16)"
                  className="group relative h-full min-h-[300px] overflow-hidden rounded-[26px] border border-[#A6A290]/35 bg-[#181715] shadow-[0_24px_54px_-16px_rgba(17,17,17,0.22)]"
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
                <span className="w-fit rounded-full bg-[#5C9688]/15 px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] text-[#2F594E]">
                  ABOUT RSA STUDIO
                </span>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#111111]">
                  Your trusted partner for creative craft &amp; sustainable digital growth
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#4E4F4B]">
                  {settings.aboutIntro}
                </p>

                <InteractiveAboutShowcase settings={settings} />
              </motion.div>
            </div>
          </div>
        </section>

        {/* Interactive 4-Step Workflow Pipeline (Obsidian Charcoal Dark Section) */}
        <section
          id="process"
          className="relative overflow-hidden bg-gradient-to-b from-[#111111] to-[#181715] py-20 text-[#F2EFE9]"
        >
          <div className="mx-auto max-w-[1280px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              className="max-w-2xl"
            >
              <span className="inline-flex rounded-full border border-[#5C9688]/40 bg-[#F2EFE9]/[0.04] px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] text-[#7DB3A6]">
                OUR WORKFLOW
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#FAF8F3]">
                Four steps from first idea to live impact
              </h2>
            </motion.div>

            <InteractiveProcessPipeline />
          </div>
        </section>

        {/* Projects / Portfolio Showcase (Warm Vintage Cream Canvas) */}
        <section id="portfolio" className="bg-[#F2EFE9] py-20 text-[#111111]">
          <div className="mx-auto max-w-[1280px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
            >
              <div>
                <span className="inline-flex rounded-full bg-[#D6522C]/15 px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] text-[#B83D1B]">
                  SELECTED WORK
                </span>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#111111]">
                  Projects &amp; Case Studies
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Filter projects by category"
                className="flex flex-wrap gap-1.5 rounded-2xl border border-[#A6A290]/35 bg-[#FAF8F3] p-1.5 shadow-sm"
              >
                {PORTFOLIO_CATEGORIES.map((category) => {
                  const active = activeCategory === category.value;
                  return (
                    <motion.button
                      key={category.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setActiveCategory(category.value)}
                      className={`relative shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'text-[#FAF8F3]' : 'text-[#4E4F4B] hover:text-[#111111]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="portfolioFilterHighlight"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className="rsa-nav-active absolute inset-0 rounded-xl"
                        />
                      )}
                      <span className="relative z-10">{category.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            {filteredPortfolio.length === 0 ? (
              <div className="mt-10 rounded-[26px] border border-[#A6A290]/35 bg-[#FAF8F3] p-12 text-center shadow-sm">
                <p className="text-base font-medium text-[#4E4F4B]">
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
                    glareColor="rgba(92, 150, 136, 0.16)"
                    className="group flex flex-col overflow-hidden rounded-[24px] border border-[#A6A290]/35 bg-[#FAF8F3] shadow-[0_14px_36px_-14px_rgba(17,17,17,0.10)] transition-shadow hover:border-[#5C9688] hover:shadow-[0_24px_48px_-14px_rgba(92,150,136,0.22)]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProject(project)}
                      aria-label={`View ${project.title} details`}
                      style={{ transform: 'translateZ(20px)' }}
                      className="relative block aspect-[16/10] w-full overflow-hidden bg-[#181715] text-left"
                    >
                      <SafeMediaImage
                        src={project.thumbnail}
                        alt={project.title}
                        fallbackTitle={project.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      {project.videoUrl && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#111111]/85 px-3 py-1 text-[11px] font-medium text-[#F2EFE9] backdrop-blur-sm">
                          <Play className="h-3 w-3 fill-[#7DB3A6] text-[#7DB3A6]" />
                          <span>Video Preview</span>
                        </span>
                      )}
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-[#6E6F6B]">
                          <span className="text-[#3B6B5F]">{project.category}</span>
                          {project.completionDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{project.completionDate}</span>
                            </>
                          )}
                          {project.isFeatured && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#D6522C]">Featured</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-2 font-display text-xl font-bold text-[#111111]">
                          {project.title}
                        </h3>
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#4E4F4B]">
                          {project.description}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-[#A6A290]/25 pt-4">
                        <span className="truncate text-xs text-[#6E6F6B]">
                          {project.tools.slice(0, 3).join(' · ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedProject(project)}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-[#D6522C] hover:text-[#B83D1B]"
                        >
                          <span>Preview</span>
                          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </button>
                      </div>
                    </div>
                  </Tilt3DCard>
                ))}
              </motion.div>
            )}
          </div>
        </section>

        {/* Studio Team & Verified Client Testimonials (Warm Ivory Canvas) */}
        <section id="team" className="border-t border-[#A6A290]/35 bg-[#FAF8F3] py-20 text-[#111111]">
          <div className="mx-auto max-w-[1280px] px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              className="max-w-2xl"
            >
              <span className="inline-flex rounded-full border border-[#5C9688]/30 bg-[#5C9688]/12 px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] text-[#2F594E]">
                STUDIO TEAM
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#111111]">
                Meet the specialists behind every launch
              </h2>
              <p className="mt-3 text-base text-[#4E4F4B]">
                Every campaign, visual identity, video edit, and software build is led directly by our
                in-house creative and engineering team.
              </p>
            </motion.div>

            {team.length === 0 ? (
              <div className="mt-10 rounded-[24px] border border-[#A6A290]/35 bg-[#F2EFE9] p-10 text-center">
                <p className="text-sm font-medium text-[#4E4F4B]">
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
                    glareColor="rgba(92, 150, 136, 0.16)"
                    className="group flex flex-col justify-between rounded-[24px] border border-[#A6A290]/35 bg-[#F2EFE9] p-6 transition-all hover:border-[#5C9688] hover:bg-white hover:shadow-xl"
                  >
                    <div>
                      <div style={{ transform: 'translateZ(28px)' }}>
                        <TeamAvatarVisual member={member} />
                      </div>
                      <h3 className="mt-5 font-display text-lg font-bold text-[#111111]">
                        {member.name}
                      </h3>
                      <p className="mt-0.5 text-sm font-medium text-[#3B6B5F]">{member.designation}</p>
                      <p className="mt-3 text-sm leading-relaxed text-[#4E4F4B]">{member.bio}</p>
                    </div>

                    <div className="mt-5 border-t border-[#A6A290]/25 pt-4">
                      <p className="text-xs leading-relaxed text-[#6E6F6B]">
                        {member.skills.join(' · ')}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedMember(member)}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#D6522C] hover:underline"
                      >
                        <span>View Profile</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Tilt3DCard>
                ))}
              </div>
            )}

            {/* Verified Client Feedback Block */}
            <div className="mt-20 border-t border-[#A6A290]/35 pt-16">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.45, ease: PREMIUM_EASE }}
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
              >
                <div>
                  <span className="inline-flex rounded-full bg-[#D6522C]/15 px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] text-[#B83D1B]">
                    CLIENT FEEDBACK
                  </span>
                  <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#111111]">
                    Verified Client Testimonials
                  </h2>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.96, y: 2 }}
                  onClick={() => setTestimonialModalOpen(true)}
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-tl-2xl rounded-br-2xl rounded-tr-[6px] rounded-bl-[6px] border border-[#5C9688] bg-gradient-to-b from-[#FAF8F3] to-[#E6EFEA] px-5 py-2.5 text-sm font-semibold text-[#28473F] shadow-[0_4px_0_#5C9688,0_12px_22px_-8px_rgba(92,150,136,0.28)] transition-all hover:border-[#3B6B5F] hover:text-[#111111]"
                >
                  <span>Share Project Feedback</span>
                </motion.button>
              </motion.div>

              {testimonials.length === 0 ? (
                <div className="mt-8 rounded-[24px] border border-[#A6A290]/35 bg-[#F2EFE9] p-10 text-center">
                  <p className="text-base font-semibold text-[#111111]">
                    Approved client reviews appear here after team verification.
                  </p>
                  <p className="mt-1.5 text-sm text-[#4E4F4B]">
                    Worked with RSA Digital Studio? Click &ldquo;Share Project Feedback&rdquo; to submit your experience.
                  </p>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {testimonials.map((t, idx) => (
                    <Tilt3DCard
                      key={t.id}
                      delay={idx * 0.06}
                      maxTilt={7}
                      glareColor="rgba(214, 82, 44, 0.14)"
                      className="group flex flex-col justify-between rounded-[24px] border border-[#A6A290]/35 bg-white p-6 shadow-sm hover:border-[#5C9688] hover:shadow-lg"
                    >
                      <p className="text-sm leading-relaxed text-[#2D2E2B]">&ldquo;{t.feedback}&rdquo;</p>
                      <footer className="mt-6 border-t border-[#A6A290]/25 pt-4">
                        <p className="font-display text-sm font-bold text-[#111111]">
                          {t.clientName}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6E6F6B]">
                          {[t.company, t.projectCategory].filter(Boolean).join(' · ')}
                        </p>
                      </footer>
                    </Tilt3DCard>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Contact, Callback & Meeting Booking (Obsidian Charcoal Section) */}
        <section
          id="contact"
          className="relative overflow-hidden bg-gradient-to-br from-[#111111] via-[#181715] to-[#1E1D1A] py-20 text-[#F2EFE9]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#D6522C]/20 blur-[110px]"
          />
          <Floating3DSphere
            className="absolute right-4 top-8 h-9 w-9 opacity-60 sm:right-10 sm:top-12 sm:h-14 sm:w-14 sm:opacity-75"
            gradient="from-[#7DB3A6] via-[#5C9688] to-[#28473F]"
            duration={7.2}
            amplitude={12}
          />
          <div className="mx-auto max-w-[1280px] px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.45, ease: PREMIUM_EASE }}
                className="lg:col-span-5"
              >
                <span className="inline-flex rounded-full border border-[#5C9688]/40 bg-[#F2EFE9]/[0.05] px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] text-[#7DB3A6]">
                  BOOK A MEETING
                </span>
                <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#FAF8F3]">
                  Let&apos;s build something remarkable together.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#C2BEB0]">
                  Share your project goals and preferred schedule. Every meeting request is reviewed by our
                  studio lead to confirm your Google Meet link and scope.
                </p>

                <div className="mt-8 space-y-3 border-t border-[#A6A290]/20 pt-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#A6A290]">
                    Direct Channels
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <motion.a
                      whileHover={{ y: -3, scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      href={`https://wa.me/${whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#A6A290]/25 bg-[#F2EFE9]/[0.05] px-4 py-2.5 text-sm font-medium text-[#F2EFE9] transition-colors hover:border-[#5C9688] hover:bg-[#F2EFE9]/[0.09]"
                    >
                      <MessageCircle className="h-4 w-4 text-[#7DB3A6]" />
                      <span>WhatsApp · {displayWhatsapp}</span>
                    </motion.a>
                    <motion.a
                      whileHover={{ y: -3, scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      href={`mailto:${displayEmail}`}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#A6A290]/25 bg-[#F2EFE9]/[0.05] px-4 py-2.5 text-sm font-medium text-[#F2EFE9] transition-colors hover:border-[#A6A290] hover:bg-[#F2EFE9]/[0.09]"
                    >
                      <Mail className="h-4 w-4 text-[#A6A290]" />
                      <span>{displayEmail}</span>
                    </motion.a>
                    <motion.a
                      whileHover={{ y: -3, scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      href={facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#A6A290]/25 bg-[#F2EFE9]/[0.05] px-4 py-2.5 text-sm font-medium text-[#F2EFE9] transition-colors hover:border-[#D6522C] hover:bg-[#F2EFE9]/[0.09]"
                    >
                      <Send className="h-4 w-4 text-[#E8704D]" />
                      <span>Facebook</span>
                    </motion.a>
                  </div>
                </div>

                {/* Quick Visitor Callback Card */}
                <div className="mt-8 rounded-2xl border border-[#A6A290]/20 bg-[#F2EFE9]/[0.04] p-5 backdrop-blur-md">
                  <p className="text-sm font-semibold text-[#FAF8F3]">Quick Callback Request</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#C2BEB0]">
                    Leave your name, Gmail, and phone number and our team will call you back.
                  </p>
                  <form onSubmit={handleQuickCallbackSubmit} className="mt-4 space-y-2.5">
                    {cbError && (
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                        {cbError}
                      </div>
                    )}
                    {cbSuccess && (
                      <div className="rounded-xl border border-[#5C9688]/40 bg-[#5C9688]/15 px-3 py-2 text-xs text-[#F2EFE9]">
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
                      className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#A6A290]/60 focus:border-[#5C9688] focus:outline-none"
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="email"
                        value={cbEmail}
                        onChange={(e) => setCbEmail(e.target.value)}
                        placeholder="Gmail / Email (Optional)"
                        className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#A6A290]/60 focus:border-[#5C9688] focus:outline-none"
                      />
                      <input
                        type="tel"
                        required
                        minLength={5}
                        value={cbPhone}
                        onChange={(e) => setCbPhone(e.target.value)}
                        placeholder="Phone / WhatsApp *"
                        className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#A6A290]/60 focus:border-[#5C9688] focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={cbNotes}
                        onChange={(e) => setCbNotes(e.target.value)}
                        placeholder="Topic or brief note (Optional)"
                        className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#A6A290]/60 focus:border-[#5C9688] focus:outline-none"
                      />
                      <MagneticShimmerButton
                        type="submit"
                        disabled={cbSending}
                        className="rsa-cta-gradient shrink-0 px-4 py-2 text-xs font-semibold text-[#FAF8F3] disabled:opacity-60"
                      >
                        {cbSending ? <Spinner size="xs" label="Sending..." /> : 'Request Call'}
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
                <div className="rounded-[28px] bg-gradient-to-br from-[#D6522C]/45 via-[#A6A290]/30 to-[#5C9688]/45 p-[1.5px] shadow-[0_24px_70px_-15px_rgba(0,0,0,0.55)]">
                  <div className="rounded-[26px] bg-[#141412]/95 p-6 backdrop-blur-xl sm:p-8">
                  {inquiryResult ? (
                    <div className="py-10 text-center">
                      <CheckCircle2 className="mx-auto h-12 w-12 text-[#7DB3A6]" />
                      <h3 className="mt-4 font-display text-2xl font-bold text-[#FAF8F3]">
                        Meeting Request Received
                      </h3>
                      <p className="mt-2 font-mono text-sm text-[#7DB3A6] tabular-nums">
                        Reference Code: {inquiryResult.inquiryCode}
                      </p>
                      <p className="mx-auto mt-3 max-w-md text-sm text-[#C2BEB0]">
                        {inquiryResult.message}
                      </p>
                      <button
                        type="button"
                        onClick={() => setInquiryResult(null)}
                        className="rsa-cta-gradient mt-6 px-6 py-2.5 text-sm font-semibold text-white"
                      >
                        Submit Another Inquiry
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleInquirySubmit} className="space-y-4">
                      {inquiryError && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                          {inquiryError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-name"
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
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
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] placeholder:text-[#A6A290]/55 focus:border-[#5C9688] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="inq-email"
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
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
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] placeholder:text-[#A6A290]/55 focus:border-[#5C9688] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-whatsapp"
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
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
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] placeholder:text-[#A6A290]/55 focus:border-[#5C9688] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="inq-company"
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
                          >
                            Company / Brand (Optional)
                          </label>
                          <input
                            id="inq-company"
                            type="text"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="Your brand or organization"
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] placeholder:text-[#A6A290]/55 focus:border-[#5C9688] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-service"
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
                          >
                            Service Needed *
                          </label>
                          <select
                            id="inq-service"
                            value={requiredService}
                            onChange={(e) => setRequiredService(e.target.value)}
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] focus:border-[#5C9688] focus:outline-none"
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
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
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
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] focus:border-[#5C9688] focus:outline-none"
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
                          className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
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
                          className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] placeholder:text-[#A6A290]/55 focus:border-[#5C9688] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="inq-date"
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
                          >
                            Preferred Meeting Date
                          </label>
                          <input
                            id="inq-date"
                            type="date"
                            value={preferredDate}
                            onChange={(e) => setPreferredDate(e.target.value)}
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] focus:border-[#5C9688] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="inq-time"
                            className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
                          >
                            Preferred Meeting Time
                          </label>
                          <input
                            id="inq-time"
                            type="time"
                            value={preferredTime}
                            onChange={(e) => setPreferredTime(e.target.value)}
                            className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] focus:border-[#5C9688] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="inq-notes"
                          className="mb-1.5 block text-xs font-medium text-[#C2BEB0]"
                        >
                          Additional Notes
                        </label>
                        <input
                          id="inq-notes"
                          type="text"
                          value={additionalNotes}
                          onChange={(e) => setAdditionalNotes(e.target.value)}
                          placeholder="Reference links or timezone details"
                          className="w-full rounded-xl border border-[#A6A290]/25 bg-[#111111]/90 px-3.5 py-2.5 text-sm text-[#F2EFE9] placeholder:text-[#A6A290]/55 focus:border-[#5C9688] focus:outline-none"
                        />
                      </div>

                      <div className="pt-2">
                        <MagneticShimmerButton
                          type="submit"
                          disabled={submittingInquiry}
                          className="rsa-cta-gradient inline-flex w-full items-center justify-center px-6 py-3.5 text-sm font-semibold text-[#FAF8F3] disabled:opacity-60"
                        >
                          {submittingInquiry ? (
                            <Spinner size="xs" label="Submitting Request..." />
                          ) : (
                            <>
                              <span>Send Project Inquiry & Book Meeting</span>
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
      <footer className="border-t border-[#A6A290]/15 bg-[#0D0D0C] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1280px] px-6 py-14">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <LogoHoldAdminTrigger
                href="#home"
                holdDurationMs={5000}
                onUnlockAdmin={onNavigateAdmin}
                onNormalClick={() => scrollToSection('home', 'home')}
                className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C9688]"
              >
                <RsaBrandLogo
                  logoText="RSA"
                  subtitle="DIGITAL STUDIO"
                  customLogoUrl={settings.logoImageUrl}
                />
              </LogoHoldAdminTrigger>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#A6A290]">
                {settings.footerDescription}
              </p>
              <p className="mt-4 text-xs text-[#6E6F6B]">{settings.locationText}</p>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FAF8F3]">Navigation</p>
              <ul className="mt-3 space-y-2 text-sm text-[#A6A290]">
                <li>
                  <a href="#home" className="hover:text-[#F2EFE9]">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-[#F2EFE9]">
                    About
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-[#F2EFE9]">
                    Services
                  </a>
                </li>
                <li>
                  <a href="#portfolio" className="hover:text-[#F2EFE9]">
                    Projects
                  </a>
                </li>
                <li>
                  <a href="#team" className="hover:text-[#F2EFE9]">
                    Team
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FAF8F3]">Services</p>
              <ul className="mt-3 space-y-2 text-sm text-[#A6A290]">
                {SHOWCASE_SERVICES.map((svc) => (
                  <li key={svc.key}>
                    <a href="#services" className="hover:text-[#F2EFE9]">
                      {svc.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FAF8F3]">Connect</p>
              <ul className="mt-3 space-y-2 text-sm text-[#A6A290]">
                <li>
                  <a href={`mailto:${displayEmail}`} className="break-all hover:text-[#F2EFE9]">
                    {displayEmail}
                  </a>
                </li>
                <li>
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F2EFE9]"
                  >
                    WhatsApp · {displayWhatsapp}
                  </a>
                </li>
                <li>
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#F2EFE9]"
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
                        className="inline-flex items-center gap-1 capitalize hover:text-[#F2EFE9]"
                      >
                        <span>{name}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#A6A290]/15 pt-6 sm:flex-row sm:items-center">
            <p className="text-xs text-[#A6A290]">{settings.copyrightText}</p>
            <p className="text-xs text-[#6E6F6B]">Design • Strategy • Technology</p>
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
