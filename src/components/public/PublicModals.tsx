import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Layers,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  PortfolioProject,
  ServiceItem,
  TeamMember,
} from '../../types/studio';
import { Spinner } from '../common/LoadingSpinner';

export function SafeMediaImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = React.useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1B1B1D] via-[#18181A] to-[#111111] p-6 text-center ${className}`}
      >
        <Layers className="mb-3 h-7 w-7 text-[#E84388]" />
        <span className="font-display text-sm font-medium text-[#A1A1AA]">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function TeamAvatarVisual({
  member,
  size = 'md',
}: {
  member: TeamMember;
  size?: 'md' | 'lg';
}) {
  const [failed, setFailed] = React.useState(false);
  const initials = member.name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => Array.from(p)[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const dim = size === 'lg' ? 'h-24 w-24 text-2xl' : 'h-20 w-20 text-lg';

  if (member.profileImage && !failed) {
    return (
      <img
        src={member.profileImage}
        alt={member.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dim} rounded-2xl border border-[#E84388]/35 object-cover`}
      />
    );
  }

  return (
    <div
      aria-label={member.name}
      className={`${dim} relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#1B1B1D] to-[#111111] font-display font-semibold tracking-tight text-white`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 80 80"
        className="absolute inset-0 h-full w-full opacity-45"
      >
        <circle cx="62" cy="18" r="24" fill="#E84388" fillOpacity="0.35" />
        <circle cx="16" cy="68" r="20" fill="#F5A623" fillOpacity="0.32" />
      </svg>
      <span className="relative z-10">{initials}</span>
    </div>
  );
}

export function ServiceDetailModal({
  service,
  onClose,
  onInquire,
}: {
  service: ServiceItem | null;
  onClose: () => void;
  onInquire: (serviceTitle: string) => void;
}) {
  if (!service) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#1B1B1D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-52 w-full overflow-hidden border-b border-white/10 bg-[#141414]">
          <SafeMediaImage
            src={service.imageUrl}
            alt={service.title}
            fallbackTitle={service.title}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1B1B1D] via-[#1B1B1D]/55 to-transparent" />
          <button
            type="button"
            aria-label="Close service details"
            onClick={onClose}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#111111]/85 text-white transition-colors hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute bottom-4 left-6 right-6">
            <p className="text-xs font-medium text-[#F472B6]">{service.tagline}</p>
            <h3
              id="service-modal-title"
              className="mt-1 font-display text-2xl font-semibold text-white"
            >
              {service.title}
            </h3>
          </div>
        </div>

        <div className="space-y-6 p-6">
          <p className="text-sm leading-relaxed text-[#A1A1AA]">{service.description}</p>

          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/85">
              Included Capabilities
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {service.features.map((feat) => (
                <div
                  key={feat}
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#141414] px-3 py-2 text-sm text-[#F5F5F5]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F5A623]" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
            <p className="text-sm font-medium text-[#D4D4D8]">
              Custom tailored — let&apos;s discuss your goals and scope.
            </p>
            <button
              type="button"
              onClick={() => {
                onInquire(service.title);
                onClose();
              }}
              className="rsa-btn-white inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-5 py-2.5 text-sm font-semibold"
            >
              <span>Inquire About This Service</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function PortfolioDetailModal({
  project,
  onClose,
  onInquire,
}: {
  project: PortfolioProject | null;
  onClose: () => void;
  onInquire: (service: string) => void;
}) {
  const [activeMediaIdx, setActiveMediaIdx] = React.useState(0);
  const [viewingVideo, setViewingVideo] = React.useState(true);

  React.useEffect(() => {
    setActiveMediaIdx(0);
    setViewingVideo(true);
  }, [project?.id]);

  if (!project) return null;

  const gallery =
    project.media && project.media.length > 0
      ? project.media
      : project.thumbnail
      ? [project.thumbnail]
      : [];
  const activeImage = gallery[activeMediaIdx] || project.thumbnail;
  const videoInfo = getVideoPlayerKind(project.videoUrl);
  const showEmbeddedVideo = Boolean(videoInfo && viewingVideo);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="portfolio-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-[#1B1B1D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#1B1B1D]/95 px-6 py-4 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
              <span className="text-[#F472B6]">{project.category}</span>
              {project.completionDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{project.completionDate}</span>
                </>
              )}
            </div>
            <h3
              id="portfolio-modal-title"
              className="mt-0.5 font-display text-xl font-semibold text-white"
            >
              {project.title}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close project preview"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#141414] text-white transition-colors hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
            {showEmbeddedVideo && videoInfo?.kind === 'direct' ? (
              <video
                src={videoInfo.src}
                poster={project.thumbnail || undefined}
                controls
                playsInline
                preload="metadata"
                className="aspect-video w-full bg-black object-contain"
              />
            ) : showEmbeddedVideo && videoInfo?.kind === 'iframe' ? (
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={videoInfo.src}
                  title={`${project.title} video preview`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : (
              <SafeMediaImage
                src={activeImage}
                alt={project.title}
                fallbackTitle={project.title}
                className="aspect-[16/10] w-full object-cover"
              />
            )}
          </div>

          {(videoInfo || gallery.length > 1) && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {videoInfo && (
                <button
                  type="button"
                  onClick={() => setViewingVideo(true)}
                  className={`inline-flex h-16 shrink-0 items-center gap-2 rounded-lg border px-4 text-xs font-medium transition-all ${
                    showEmbeddedVideo
                      ? 'border-[#E84388] bg-[#E84388]/20 text-white'
                      : 'border-white/15 bg-[#141414] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <Play className="h-4 w-4 text-[#F472B6]" />
                  <span>Video Preview</span>
                </button>
              )}
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => {
                    setViewingVideo(false);
                    setActiveMediaIdx(idx);
                  }}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border transition-all ${
                    !showEmbeddedVideo && idx === activeMediaIdx
                      ? 'border-[#F5A623] opacity-100'
                      : 'border-white/15 opacity-60 hover:opacity-90'
                  }`}
                >
                  <SafeMediaImage
                    src={imgUrl}
                    alt={`${project.title} preview ${idx + 1}`}
                    fallbackTitle={`Image ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {project.videoUrl && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#141414] px-4 py-3">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-white">
                <Play className="h-4 w-4 text-[#F472B6]" />
                <span>Video source attached</span>
              </span>
              <a
                href={project.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5A623] hover:underline"
              >
                <span>Open in new tab</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          <p className="text-base leading-relaxed text-[#A1A1AA]">{project.description}</p>

          <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
            <div>
              <span className="text-xs font-medium text-[#8E8E93]">Tools &amp; Technologies</span>
              <p className="mt-1 text-sm text-white">
                {project.tools.length > 0 ? project.tools.join(' · ') : 'Custom Studio Stack'}
              </p>
            </div>
            <div>
              <span className="text-xs font-medium text-[#8E8E93]">Completion Date</span>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-white tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-[#F472B6]" />
                <span>{project.completionDate || 'Recent Project'}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
            {project.liveUrl ? (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/50 hover:bg-white/5"
              >
                <span>View Live Case Study</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            ) : (
              <span className="text-xs text-[#8E8E93]">Private Client Deployment</span>
            )}
            <button
              type="button"
              onClick={() => {
                onInquire(project.category);
                onClose();
              }}
              className="rsa-btn-white inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-5 py-2.5 text-sm font-semibold"
            >
              <span>Start Similar Project</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function TeamMemberModal({
  member,
  onClose,
}: {
  member: TeamMember | null;
  onClose: () => void;
}) {
  if (!member) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#1B1B1D] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <TeamAvatarVisual member={member} size="lg" />
            <div>
              <h3 id="team-modal-title" className="font-display text-xl font-semibold text-white">
                {member.name}
              </h3>
              <p className="mt-0.5 text-sm text-[#F472B6]">{member.designation}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close team member profile"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#141414] text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-[#A1A1AA]">{member.bio}</p>

        <div className="mt-5 border-t border-white/10 pt-4">
          <span className="text-xs font-medium text-[#8E8E93]">Core Skills</span>
          <p className="mt-1.5 text-sm text-white">{member.skills.join(' · ')}</p>
        </div>

        {Object.entries(member.socialLinks || {}).filter(([, url]) => Boolean(url)).length > 0 && (
          <div className="mt-5 flex flex-wrap gap-3 border-t border-white/10 pt-4">
            {Object.entries(member.socialLinks).map(([platform, url]) =>
              url ? (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium capitalize text-white hover:border-[#E84388]"
                >
                  <span>
                    {platform === 'website'
                      ? 'Portfolio'
                      : platform === 'linkedin'
                      ? 'LinkedIn'
                      : platform}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function TestimonialSubmissionModal({
  open,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [clientName, setClientName] = React.useState('');
  const [clientEmail, setClientEmail] = React.useState('');
  const [clientPhone, setClientPhone] = React.useState('');
  const [company, setCompany] = React.useState('');
  const [role, setRole] = React.useState('');
  const [projectCategory, setProjectCategory] = React.useState('Web Development');
  const [feedback, setFeedback] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');
  const [done, setDone] = React.useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const trimmedName = clientName.trim();
    const trimmedFeedback = feedback.trim();
    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (trimmedFeedback.length < 5) {
      setError('Please write at least 5 characters about your experience.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/testimonials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: trimmedName,
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim(),
          company: company.trim(),
          role: role.trim(),
          projectCategory,
          feedback: trimmedFeedback,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit your feedback. Please try again.');
      } else {
        setDone(true);
        onSubmitted();
      }
    } catch {
      setError('Network error while submitting your feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="testimonial-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#1B1B1D] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h3 id="testimonial-modal-title" className="font-display text-lg font-semibold text-white">
            Share Client Feedback
          </h3>
          <button
            type="button"
            aria-label="Close feedback form"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="py-6 text-center">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#F5A623]" />
            <p className="text-base font-medium text-white">Thank you for sharing your experience.</p>
            <p className="mt-1 text-sm text-[#8E8E93]">
              Your feedback will appear on the site once approved by our team.
            </p>
            <button
              type="button"
              onClick={() => {
                setDone(false);
                setClientName('');
                setClientEmail('');
                setClientPhone('');
                setCompany('');
                setRole('');
                setFeedback('');
                onClose();
              }}
              className="rsa-btn-white mt-5 px-6 py-2 text-sm font-semibold"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-[#E84388]/40 bg-[#E84388]/15 px-3 py-2 text-sm text-white">
                {error}
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#E84388] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
                  Gmail / Email (Optional)
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
                  Phone / WhatsApp (Optional)
                </label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="+880 1XXX-XXXXXX"
                  className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
                  Company / Brand
                </label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#E84388] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
                  Project Category *
                </label>
                <select
                  value={projectCategory}
                  onChange={(e) => setProjectCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#E84388] focus:outline-none"
                >
                  <option value="Digital Marketing">Digital Marketing</option>
                  <option value="Graphics Design">Graphics Design</option>
                  <option value="Video Editing">Video Editing</option>
                  <option value="Web Development">Full Stack Development</option>
                  <option value="Branding">Branding</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
                Your Experience &amp; Feedback *
              </label>
              <textarea
                required
                minLength={5}
                rows={4}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Share how our collaboration and final deliverables helped your brand..."
                className="w-full rounded-xl border border-white/15 bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E5E62] focus:border-[#E84388] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/20 px-4 py-2 text-sm text-[#A1A1AA] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rsa-btn-white inline-flex items-center justify-center px-5 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? <Spinner size="xs" label="Submitting..." /> : 'Submit Feedback'}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}

function getVideoPlayerKind(
  rawUrl: string
): { kind: 'direct' | 'iframe'; src: string } | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('/uploads/') ||
    /\.(mp4|webm|mov|ogv|m4v)(\?.*)?$/i.test(trimmed)
  ) {
    return { kind: 'direct', src: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam) return { kind: 'iframe', src: `https://www.youtube.com/embed/${vParam}` };
      const segs = parsed.pathname.split('/').filter(Boolean);
      if ((segs[0] === 'shorts' || segs[0] === 'embed') && segs[1]) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${segs[1]}` };
      }
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
      }
    }
  } catch {
    return null;
  }

  return null;
}
