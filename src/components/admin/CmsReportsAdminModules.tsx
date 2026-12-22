import React from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Plus,
  Printer,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import type {
  AuditLogRecord,
  AuthUser,
  ClientInquiry,
  ClientRecord,
  ExpenseRecord,
  IncomeTransaction,
  InquiryStatus,
  MediaAssetRecord,
  MeetingRecord,
  MeetingStatus,
  OrderRecord,
  PortfolioProject,
  ServiceItem,
  TeamEarningRecord,
  Testimonial,
  UserRole,
  WebsiteSettings,
} from '../../types/studio';
import { formatMoney } from './OverviewModule';
import { Spinner } from '../common/LoadingSpinner';
import { AdminActionButton } from './AdminMotionPrimitives';

// ============================================================================
// 8. BOOKING & INQUIRY MANAGEMENT
// ============================================================================
export function BookingsModule({
  currency,
  inquiries,
  meetings,
  apiFetch,
  onReload,
}: {
  currency: string;
  inquiries: ClientInquiry[];
  meetings: MeetingRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [converting, setConverting] = React.useState<ClientInquiry | null>(null);
  const [agreedAmount, setAgreedAmount] = React.useState('50000');
  const [deliveryDate, setDeliveryDate] = React.useState('');

  const [editingMeeting, setEditingMeeting] = React.useState<MeetingRecord | null>(null);
  const [meetStatus, setMeetStatus] = React.useState<MeetingStatus>('Confirmed');
  const [confirmedDate, setConfirmedDate] = React.useState('');
  const [confirmedTime, setConfirmedTime] = React.useState('');
  const [suggestedDate, setSuggestedDate] = React.useState('');
  const [suggestedTime, setSuggestedTime] = React.useState('');
  const [meetLink, setMeetLink] = React.useState('');
  const [meetNotes, setMeetNotes] = React.useState('');

  async function updateInquiryStatus(id: number, status: InquiryStatus) {
    const res = await apiFetch(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) await onReload();
  }

  async function handleConvertOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!converting) return;
    const numericAmount = Number(agreedAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) return;
    const res = await apiFetch(`/api/admin/inquiries/${converting.id}/convert`, {
      method: 'POST',
      body: JSON.stringify({
        agreedAmount: numericAmount,
        deliveryDate,
      }),
    });
    if (res.ok) {
      setConverting(null);
      await onReload();
    }
  }

  function openMeetingEditor(m: MeetingRecord) {
    setEditingMeeting(m);
    setMeetStatus(m.status);
    setConfirmedDate(m.confirmedDate || m.requestedDate);
    setConfirmedTime(m.confirmedTime || m.requestedTime);
    setSuggestedDate(m.suggestedDate);
    setSuggestedTime(m.suggestedTime);
    setMeetLink(m.meetLink);
    setMeetNotes(m.notes);
  }

  async function saveMeeting(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMeeting) return;
    const trimmedLink = meetLink.trim();
    const normalizedLink =
      trimmedLink && !/^https?:\/\//i.test(trimmedLink) ? `https://${trimmedLink}` : trimmedLink;
    const res = await apiFetch(`/api/admin/meetings/${editingMeeting.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: meetStatus,
        confirmedDate: confirmedDate.trim(),
        confirmedTime: confirmedTime.trim(),
        suggestedDate: suggestedDate.trim(),
        suggestedTime: suggestedTime.trim(),
        meetLink: normalizedLink,
        notes: meetNotes.trim(),
      }),
    });
    if (res.ok) {
      setEditingMeeting(null);
      await onReload();
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-lg font-semibold text-white">Client Inquiries</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#A1A1AA]/20 text-xs text-[#A1A1AA]">
              <tr>
                <th className="px-4 py-3">Inquiry ID</th>
                <th className="px-4 py-3">Client & Contact</th>
                <th className="px-4 py-3">Service & Brief</th>
                <th className="px-4 py-3">Preferred Slot</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A1A1AA]/12">
              {inquiries.map((inq) => (
                <tr key={inq.id}>
                  <td className="px-4 py-3 font-mono text-xs text-[#F472B6]">{inq.inquiryCode}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{inq.fullName}</p>
                    <p className="text-xs text-[#A1A1AA]">
                      {inq.email} · {inq.whatsapp} · {inq.contactMethod}
                    </p>
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <p className="text-xs font-medium text-white">{inq.requiredService}</p>
                    <p className="line-clamp-2 text-xs text-[#A1A1AA]">{inq.projectDescription}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#A1A1AA]">
                    {inq.preferredDate || 'Flexible'} {inq.preferredTime}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for ${inq.inquiryCode}`}
                      value={inq.status}
                      onChange={(e) => updateInquiryStatus(inq.id, e.target.value as InquiryStatus)}
                      className="rounded border border-[#A1A1AA]/20 bg-[#141414]/90 px-2 py-1 text-xs text-white"
                    >
                      {[
                        'New',
                        'Contacted',
                        'Meeting Scheduled',
                        'Negotiation',
                        'Converted to Order',
                        'Rejected',
                      ].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {inq.status !== 'Converted to Order' && (
                      <AdminActionButton
                        variant="primary"
                        loadingLabel="Opening..."
                        onClick={() => setConverting(inq)}
                        className="px-3 py-1.5 text-xs"
                      >
                        Convert to Order
                      </AdminActionButton>
                    )}
                  </td>
                </tr>
              ))}
              {inquiries.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#A1A1AA]">
                    No client inquiries received yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="font-display text-lg font-semibold text-white">
          Meeting Requests & Google Meet Scheduling
        </h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#A1A1AA]/20 text-xs text-[#A1A1AA]">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3">Confirmed / Suggested</th>
                <th className="px-4 py-3">Google Meet Link</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A1A1AA]/12">
              {meetings.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{m.clientName}</p>
                    <p className="text-xs text-[#A1A1AA]">{m.clientEmail}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#A1A1AA]">
                    {m.requestedDate || '—'} {m.requestedTime}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-white">
                    {m.confirmedDate
                      ? `${m.confirmedDate} ${m.confirmedTime}`
                      : m.suggestedDate
                      ? `Alt: ${m.suggestedDate} ${m.suggestedTime}`
                      : 'Pending confirmation'}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {m.meetLink ? (
                      <a
                        href={m.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rsa-admin-btn rsa-admin-btn-edit px-2.5 py-1 text-[11px]"
                      >
                        <span>Join Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-[#A1A1AA]">Not added</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-white">{m.status}</td>
                  <td className="px-4 py-3 text-right">
                    <AdminActionButton
                      variant="edit"
                      loadingLabel="Opening..."
                      onClick={() => openMeetingEditor(m)}
                      className="px-3 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Schedule / Update</span>
                    </AdminActionButton>
                  </td>
                </tr>
              ))}
              {meetings.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#A1A1AA]">
                    No meeting requests yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {converting && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <h3 className="font-display text-lg font-semibold text-white">
              Convert {converting.inquiryCode} to Order
            </h3>
            <form onSubmit={handleConvertOrder} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[#A1A1AA]">
                  Negotiated Project Amount ({currency}) *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={agreedAmount}
                  onChange={(e) => setAgreedAmount(e.target.value)}
                  className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#A1A1AA]">Target Delivery Date</label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setConverting(null)} className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]">Cancel</button>
                <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-sm font-medium text-white">Create Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingMeeting && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                Manage Meeting — {editingMeeting.clientName}
              </h3>
              <button type="button" onClick={() => setEditingMeeting(null)} className="text-[#A1A1AA]"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={saveMeeting} className="mt-4 space-y-3">
              <select
                value={meetStatus}
                onChange={(e) => setMeetStatus(e.target.value as MeetingStatus)}
                className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
              >
                <option value="Requested">Requested</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Suggested Alternative">Suggest Another Date</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Rejected / Cancelled</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#A1A1AA]">Confirmed Date</label>
                  <input type="date" value={confirmedDate} onChange={(e) => setConfirmedDate(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#A1A1AA]">Confirmed Time</label>
                  <input type="time" value={confirmedTime} onChange={(e) => setConfirmedTime(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#A1A1AA]">Suggested Alt Date</label>
                  <input type="date" value={suggestedDate} onChange={(e) => setSuggestedDate(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#A1A1AA]">Suggested Alt Time</label>
                  <input type="time" value={suggestedTime} onChange={(e) => setSuggestedTime(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                </div>
              </div>
              <input
                type="url"
                placeholder="Google Meet Link (https://meet.google.com/...)"
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
              />
              <textarea
                rows={2}
                placeholder="Confirmation notes"
                value={meetNotes}
                onChange={(e) => setMeetNotes(e.target.value)}
                className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingMeeting(null)} className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]">Cancel</button>
                <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-sm font-medium text-white">Save Meeting</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 9. PORTFOLIO MANAGEMENT
// ============================================================================
export function PortfolioAdminModule({
  portfolio,
  apiFetch,
  onReload,
}: {
  portfolio: PortfolioProject[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [editing, setEditing] = React.useState<PortfolioProject | null>(null);
  const [showModal, setShowModal] = React.useState(false);

  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<PortfolioProject['category']>('Web Development');
  const [thumbnail, setThumbnail] = React.useState('');
  const [videoUrl, setVideoUrl] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [completionDate, setCompletionDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [toolsText, setToolsText] = React.useState('React, TypeScript, Tailwind CSS');
  const [liveUrl, setLiveUrl] = React.useState('');
  const [isPublished, setIsPublished] = React.useState(true);
  const [isFeatured, setIsFeatured] = React.useState(false);
  const [uploadingKind, setUploadingKind] = React.useState<'video' | 'image' | null>(null);
  const [formError, setFormError] = React.useState('');

  function openNew() {
    setEditing(null);
    setTitle('');
    setCategory('Web Development');
    setThumbnail('');
    setVideoUrl('');
    setDescription('');
    setCompletionDate(new Date().toISOString().slice(0, 10));
    setToolsText('React, TypeScript');
    setLiveUrl('');
    setIsPublished(true);
    setIsFeatured(false);
    setFormError('');
    setShowModal(true);
  }

  function openEdit(p: PortfolioProject) {
    setEditing(p);
    setTitle(p.title);
    setCategory(p.category);
    setThumbnail(p.thumbnail);
    setVideoUrl(p.videoUrl);
    setDescription(p.description);
    setCompletionDate(p.completionDate);
    setToolsText(p.tools.join(', '));
    setLiveUrl(p.liveUrl);
    setIsPublished(p.isPublished);
    setIsFeatured(p.isFeatured);
    setFormError('');
    setShowModal(true);
  }

  async function handleFileUpload(file: File | undefined, kind: 'video' | 'image') {
    if (!file) return;
    setFormError('');
    if (file.size === 0) {
      setFormError('Selected file is empty.');
      return;
    }
    setUploadingKind(kind);
    try {
      const contentType =
        file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg');
      const res = await apiFetch('/api/admin/media-upload', {
        method: 'POST',
        headers: {
          'Content-Type': contentType,
          'x-file-name': encodeURIComponent(file.name),
        },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || `Failed to upload ${kind}.`);
        return;
      }
      if (kind === 'video') {
        setVideoUrl(data.url);
      } else {
        setThumbnail(data.url);
      }
    } catch {
      setFormError(`Network error while uploading ${kind}.`);
    } finally {
      setUploadingKind(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedLiveUrl = liveUrl.trim();
    const normalizedLiveUrl =
      trimmedLiveUrl && !/^https?:\/\//i.test(trimmedLiveUrl) && !trimmedLiveUrl.startsWith('/')
        ? `https://${trimmedLiveUrl}`
        : trimmedLiveUrl;

    if (trimmedTitle.length < 2) {
      setFormError('Project title must be at least 2 characters.');
      return;
    }
    if (trimmedDesc.length < 3) {
      setFormError('Description must be at least 3 characters.');
      return;
    }

    const payload = {
      title: trimmedTitle,
      category,
      thumbnail: thumbnail.trim(),
      media: thumbnail.trim() ? [thumbnail.trim()] : [],
      videoUrl: videoUrl.trim(),
      description: trimmedDesc,
      completionDate,
      tools: toolsText.split(',').map((t) => t.trim()).filter(Boolean),
      liveUrl: normalizedLiveUrl,
      isPublished,
      isFeatured,
    };
    const res = editing
      ? await apiFetch(`/api/admin/portfolio/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : await apiFetch('/api/admin/portfolio', { method: 'POST', body: JSON.stringify(payload) });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      setFormError(errData.error || 'Could not save portfolio project. Ensure title & description are valid.');
      return;
    }
    setShowModal(false);
    await onReload();
  }

  async function toggleFlag(p: PortfolioProject, field: 'isPublished' | 'isFeatured') {
    await apiFetch(`/api/admin/portfolio/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ [field]: !p[field] }),
    });
    await onReload();
  }

  async function handleDelete(id: number) {
    await apiFetch(`/api/admin/portfolio/${id}`, { method: 'DELETE' });
    await onReload();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#A1A1AA]">
          Published projects automatically update the public portfolio showcase.
        </p>
        <AdminActionButton
          variant="primary"
          loadingLabel="Opening..."
          onClick={openNew}
          className="px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4" />
          <span>Add Project</span>
        </AdminActionButton>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {portfolio.map((p) => (
          <div key={p.id} className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#F472B6]">{p.category}</p>
                <h3 className="mt-0.5 font-display text-base font-semibold text-white">{p.title}</h3>
              </div>
              <button
                type="button"
                aria-label={`Toggle featured for ${p.title}`}
                onClick={() => toggleFlag(p, 'isFeatured')}
                className={`rounded-md p-1.5 ${p.isFeatured ? 'text-amber-400' : 'text-[#A1A1AA]'}`}
              >
                <Star className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 line-clamp-2 text-xs text-[#A1A1AA]">{p.description}</p>
            {p.videoUrl && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#F16A4C]">
                <Video className="h-3.5 w-3.5" />
                <span>Video Attached</span>
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#A1A1AA]/14 pt-3 text-xs">
              <AdminActionButton
                variant={p.isPublished ? 'success' : 'warning'}
                loadingLabel="Updating..."
                onClick={() => toggleFlag(p, 'isPublished')}
                className="px-2.5 py-1.5 text-[11px]"
              >
                {p.isPublished ? 'Published' : 'Draft'}
              </AdminActionButton>
              <div className="flex items-center gap-2">
                <AdminActionButton
                  variant="edit"
                  loadingLabel="Wait..."
                  onClick={() => openEdit(p)}
                  className="px-2.5 py-1.5 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </AdminActionButton>
                <AdminActionButton
                  variant="danger"
                  loadingLabel="Deleting..."
                  onClick={() => handleDelete(p.id)}
                  className="px-2.5 py-1.5 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </AdminActionButton>
              </div>
            </div>
          </div>
        ))}
      </div>
      {portfolio.length === 0 && (
        <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-10 text-center text-xs text-[#A1A1AA]">
          No portfolio projects added yet. Click “Add Project” to showcase your studio work on the public website.
        </div>
      )}

      {showModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {editing ? 'Edit Portfolio Project' : 'Add Portfolio Project'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-[#A1A1AA]"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              {formError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {formError}
                </div>
              )}
              <input type="text" required placeholder="Project Title *" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <div className="grid grid-cols-2 gap-3">
                <select value={category} onChange={(e) => setCategory(e.target.value as PortfolioProject['category'])} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white">
                  <option value="Digital Marketing">Digital Marketing</option>
                  <option value="Graphics Design">Graphics Design</option>
                  <option value="Video Editing">Video Editing</option>
                  <option value="Motion Graphics">Motion Graphics</option>
                  <option value="Web Development">Web Development</option>
                  <option value="Branding">Branding</option>
                </select>
                <input type="date" value={completionDate} onChange={(e) => setCompletionDate(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              </div>
              <div className="space-y-1.5 rounded-xl border border-[#A1A1AA]/20 bg-[#141414]/75 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#A1A1AA]">Thumbnail Image</span>
                  <label className="rsa-admin-btn rsa-admin-btn-edit px-2.5 py-1 text-[11px]">
                    {uploadingKind === 'image' ? (
                      <Spinner size="xs" label="Uploading..." />
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Image</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      className="hidden"
                      disabled={uploadingKind !== null}
                      onChange={(e) => handleFileUpload(e.target.files?.[0], 'image')}
                    />
                  </label>
                </div>
                <input type="text" placeholder="Thumbnail URL or uploaded path" value={thumbnail} onChange={(e) => setThumbnail(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              </div>
              <div className="space-y-1.5 rounded-xl border border-[#A1A1AA]/20 bg-[#141414]/75 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#A1A1AA]">Project Video (MP4/WebM/MOV or URL)</span>
                  <label className="rsa-admin-btn rsa-admin-btn-edit px-2.5 py-1 text-[11px]">
                    {uploadingKind === 'video' ? (
                      <Spinner size="xs" label="Uploading Video..." />
                    ) : (
                      <>
                        <Video className="h-3.5 w-3.5" />
                        <span>Upload Video File</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/*"
                      className="hidden"
                      disabled={uploadingKind !== null}
                      onChange={(e) => handleFileUpload(e.target.files?.[0], 'video')}
                    />
                  </label>
                </div>
                <input type="text" placeholder="Video URL (YouTube, Vimeo, MP4, or uploaded video)" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              </div>
              <textarea rows={3} required minLength={3} placeholder="Description * (min 3 characters)" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <input type="text" placeholder="Tools Used (comma-separated)" value={toolsText} onChange={(e) => setToolsText(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <input type="text" placeholder="Live Project URL (optional)" value={liveUrl} onChange={(e) => setLiveUrl(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <div className="flex gap-6 pt-1 text-xs text-white">
                <label className="flex items-center gap-2"><input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} /> Published</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} /> Featured</label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]">Cancel</button>
                <button type="submit" disabled={uploadingKind !== null} className="rsa-cta-gradient inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {uploadingKind ? <Spinner size="xs" label="Uploading..." /> : 'Save Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 10. WEBSITE CONTENT MANAGEMENT (CMS + TESTIMONIALS APPROVAL)
// ============================================================================
export function CmsModule({
  settings,
  services,
  testimonials,
  mediaAssets = [],
  apiFetch,
  onReload,
}: {
  settings: WebsiteSettings;
  services: ServiceItem[];
  testimonials: Testimonial[];
  mediaAssets?: MediaAssetRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [draft, setDraft] = React.useState<WebsiteSettings>(settings);
  const [savedMsg, setSavedMsg] = React.useState('');

  const [editingService, setEditingService] = React.useState<ServiceItem | null>(null);
  const [srvTitle, setSrvTitle] = React.useState('');
  const [srvTagline, setSrvTagline] = React.useState('');
  const [srvDesc, setSrvDesc] = React.useState('');
  const [srvFeatures, setSrvFeatures] = React.useState('');
  const [srvSaving, setSrvSaving] = React.useState(false);

  React.useEffect(() => {
    setDraft(settings);
  }, [settings]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg('');
    const res = await apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(draft),
    });
    if (res.ok) {
      setSavedMsg('Published to public website.');
      await onReload();
    }
  }

  function openServiceEditor(s: ServiceItem) {
    setEditingService(s);
    setSrvTitle(s.title);
    setSrvTagline(s.tagline);
    setSrvDesc(s.description);
    setSrvFeatures(s.features.join(', '));
  }

  async function saveServiceEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingService) return;
    setSrvSaving(true);
    try {
      const res = await apiFetch(`/api/admin/services/${editingService.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: srvTitle.trim(),
          tagline: srvTagline.trim(),
          description: srvDesc.trim(),
          features: srvFeatures
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean),
        }),
      });
      if (res.ok) {
        setEditingService(null);
        await onReload();
      }
    } finally {
      setSrvSaving(false);
    }
  }

  async function toggleTestimonial(id: number, isApproved: boolean) {
    await apiFetch(`/api/admin/testimonials/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isApproved }),
    });
    await onReload();
  }

  return (
    <div className="space-y-8">
      <form onSubmit={saveSettings} className="space-y-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
        <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Website Copy, Brand & Contact Settings
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Changes publish immediately to the public website.
            </p>
          </div>
          {savedMsg && <span className="text-xs text-emerald-400">{savedMsg}</span>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[#A1A1AA]">Logo / Brand Text</label>
            <input type="text" value={draft.logoText} onChange={(e) => setDraft({ ...draft, logoText: e.target.value, brandName: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#A1A1AA]">Studio Tagline</label>
            <input type="text" value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#A1A1AA]">Hero Headline</label>
          <input type="text" value={draft.heroHeadline} onChange={(e) => setDraft({ ...draft, heroHeadline: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#A1A1AA]">Hero Description</label>
          <textarea rows={2} value={draft.heroDescription} onChange={(e) => setDraft({ ...draft, heroDescription: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#A1A1AA]">About Us Introduction</label>
          <textarea rows={2} value={draft.aboutIntro} onChange={(e) => setDraft({ ...draft, aboutIntro: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-[#A1A1AA]">Contact Email</label>
            <input type="email" value={draft.contactEmail} onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#A1A1AA]">WhatsApp Number</label>
            <input type="text" value={draft.whatsappNumber} onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#A1A1AA]">Messenger URL</label>
            <input type="url" value={draft.messengerUrl} onChange={(e) => setDraft({ ...draft, messengerUrl: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#A1A1AA]">Footer Description</label>
          <input type="text" value={draft.footerDescription} onChange={(e) => setDraft({ ...draft, footerDescription: e.target.value })} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
        </div>

        <div className="flex justify-end">
          <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-5 py-2 text-sm font-medium text-white">
            Publish Website Changes
          </button>
        </div>
      </form>

      {/* Editable Published Services */}
      <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
        <h3 className="font-display text-base font-semibold text-white">Published Services ({services.length})</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <div key={s.id} className="flex items-start justify-between gap-3 rounded-lg border border-[#A1A1AA]/14 bg-[#141414]/90 p-3.5 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-white">{s.title}</p>
                <p className="mt-0.5 text-[11px] text-[#F16A4C]">{s.tagline}</p>
                <p className="mt-1 text-[#A1A1AA]">{s.features.join(' · ')}</p>
              </div>
              <AdminActionButton
                variant="edit"
                loadingLabel="Wait..."
                onClick={() => openServiceEditor(s)}
                className="shrink-0 px-2.5 py-1.5 text-[11px]"
              >
                <Edit3 className="h-3 w-3" />
                <span>Edit</span>
              </AdminActionButton>
            </div>
          ))}
        </div>
      </div>

      {editingService && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                Edit Service — {editingService.title}
              </h3>
              <button type="button" onClick={() => setEditingService(null)} className="text-[#A1A1AA]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={saveServiceEdit} className="mt-4 space-y-3">
              <input type="text" required value={srvTitle} onChange={(e) => setSrvTitle(e.target.value)} placeholder="Service Title" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <input type="text" required value={srvTagline} onChange={(e) => setSrvTagline(e.target.value)} placeholder="Tagline" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <textarea rows={3} required value={srvDesc} onChange={(e) => setSrvDesc(e.target.value)} placeholder="Description" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <textarea rows={2} value={srvFeatures} onChange={(e) => setSrvFeatures(e.target.value)} placeholder="Features (comma-separated)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingService(null)} className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]">Cancel</button>
                <button type="submit" disabled={srvSaving} className="rsa-cta-gradient inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {srvSaving ? <Spinner size="xs" label="Saving..." /> : 'Save Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Testimonials Moderation Queue */}
      <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
        <h3 className="font-display text-base font-semibold text-white">
          Testimonials Approval Queue
        </h3>
        <p className="mt-0.5 text-xs text-[#A1A1AA]">
          Submitted testimonials remain hidden until explicitly approved by an admin.
        </p>
        <div className="mt-4 space-y-3">
          {testimonials.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#A1A1AA]/14 bg-[#141414]/90 p-4">
              <div>
                <p className="text-sm font-medium text-white">
                  {t.clientName} · {t.company || t.projectCategory}
                </p>
                {(t.clientEmail || t.clientPhone) && (
                  <p className="mt-0.5 font-mono text-[11px] text-[#F16A4C]">
                    {[t.clientEmail, t.clientPhone].filter(Boolean).join(' · ')}
                  </p>
                )}
                <p className="mt-1 text-xs text-[#A1A1AA]">“{t.feedback}”</p>
              </div>
              <div className="flex items-center gap-2">
                <AdminActionButton
                  variant={t.isApproved ? 'success' : 'primary'}
                  loadingLabel="Updating..."
                  onClick={() => toggleTestimonial(t.id, !t.isApproved)}
                  className="px-3 py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{t.isApproved ? 'Approved (Public)' : 'Approve & Publish'}</span>
                </AdminActionButton>
                <AdminActionButton
                  variant="danger"
                  ariaLabel={`Delete testimonial ${t.id}`}
                  loadingLabel="Deleting..."
                  onClick={async () => {
                    await apiFetch(`/api/admin/testimonials/${t.id}`, { method: 'DELETE' });
                    await onReload();
                  }}
                  className="px-2.5 py-1.5 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </AdminActionButton>
              </div>
            </div>
          ))}
          {testimonials.length === 0 && (
            <p className="py-4 text-xs text-[#A1A1AA]">No client testimonials submitted yet.</p>
          )}
        </div>
      </div>

      {/* Uploaded Media Assets Ledger */}
      <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
        <h3 className="font-display text-base font-semibold text-white">
          Uploaded Media Library ({mediaAssets.length})
        </h3>
        <p className="mt-0.5 text-xs text-[#A1A1AA]">
          Every image or video uploaded in Portfolio Management is cataloged in the media_assets table.
        </p>
        {mediaAssets.length === 0 ? (
          <p className="mt-3 text-xs text-[#A1A1AA]">No uploaded media files yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mediaAssets.map((m) => (
              <div key={m.id} className="rounded-lg border border-[#A1A1AA]/14 bg-[#141414]/90 p-3 text-xs">
                <p className="truncate font-medium text-white">{m.originalName || m.fileName}</p>
                <p className="mt-1 font-mono text-[11px] text-[#F16A4C]">
                  {m.mediaKind.toUpperCase()} · {Math.max(1, Math.round(m.fileSize / 1024))} KB
                </p>
                <p className="mt-1 truncate font-mono text-[11px] text-[#A1A1AA]">{m.url}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 11. REPORTS & ANALYTICS (CSV + Printable PDF Export)
// ============================================================================
export function ReportsModule({
  currency,
  orders,
  clients,
  incomeTransactions,
  expenses,
  teamEarnings,
}: {
  currency: string;
  orders: OrderRecord[];
  clients: ClientRecord[];
  incomeTransactions: IncomeTransaction[];
  expenses: ExpenseRecord[];
  teamEarnings: TeamEarningRecord[];
}) {
  const [reportType, setReportType] = React.useState<
    | 'monthly-income'
    | 'monthly-expenses'
    | 'marketing-expenses'
    | 'project-profit'
    | 'team-earnings'
    | 'outstanding'
    | 'clients'
    | 'annual-summary'
  >('project-profit');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');

  const { headers, rows } = React.useMemo(() => {
    const inRange = (d: string) => {
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    switch (reportType) {
      case 'monthly-income':
        return {
          headers: ['Transaction ID', 'Order', 'Client', 'Date', 'Method', 'Status', 'Amount'],
          rows: incomeTransactions
            .filter((t) => inRange(t.transactionDate))
            .map((t) => [
              t.transactionCode,
              t.orderNumber || '',
              t.clientName || '',
              t.transactionDate,
              t.paymentMethod,
              t.paymentStatus,
              String(t.amount),
            ]),
        };
      case 'monthly-expenses':
        return {
          headers: ['Expense ID', 'Title', 'Category', 'Order', 'Date', 'Amount'],
          rows: expenses
            .filter((e) => inRange(e.expenseDate))
            .map((e) => [
              e.expenseCode,
              e.title,
              e.category,
              e.orderNumber || 'Overhead',
              e.expenseDate,
              String(e.amount),
            ]),
        };
      case 'marketing-expenses':
        return {
          headers: ['Expense ID', 'Title', 'Category', 'Order', 'Date', 'Amount'],
          rows: expenses
            .filter(
              (e) =>
                (e.category === 'Marketing Expenses' ||
                  e.category === 'Advertising Expenses') &&
                inRange(e.expenseDate)
            )
            .map((e) => [
              e.expenseCode,
              e.title,
              e.category,
              e.orderNumber || 'Studio',
              e.expenseDate,
              String(e.amount),
            ]),
        };
      case 'team-earnings':
        return {
          headers: ['Order', 'Project', 'Member', 'Share %', 'Net Profit Basis', 'Earned', 'Status'],
          rows: teamEarnings.map((te) => [
            te.orderNumber || '',
            te.projectName || '',
            te.memberName || '',
            `${te.percentage}%`,
            String(te.netProfitBasis),
            String(te.earnedAmount),
            te.status,
          ]),
        };
      case 'outstanding':
        return {
          headers: ['Order #', 'Client', 'Project', 'Agreed', 'Received', 'Remaining Balance'],
          rows: orders
            .filter((o) => (o.remainingBalance || 0) > 0 && o.status !== 'Cancelled')
            .map((o) => [
              o.orderNumber,
              o.clientName || '',
              o.projectName,
              String(o.agreedAmount),
              String(o.amountReceived || 0),
              String(o.remainingBalance || 0),
            ]),
        };
      case 'clients':
        return {
          headers: ['Client', 'Company', 'Email', 'Orders', 'Project Value', 'Received', 'Balance'],
          rows: clients.map((c) => [
            c.name,
            c.companyName,
            c.email,
            String(c.orderCount || 0),
            String(c.totalProjectValue || 0),
            String(c.totalReceivedPayments || 0),
            String(c.outstandingBalance || 0),
          ]),
        };
      case 'annual-summary': {
        const paid = incomeTransactions
          .filter((t) => t.paymentStatus === 'Paid' && inRange(t.transactionDate))
          .reduce((s, t) => s + t.amount, 0);
        const exp = expenses
          .filter((e) => inRange(e.expenseDate))
          .reduce((s, e) => s + e.amount, 0);
        return {
          headers: ['Metric', 'Value'],
          rows: [
            ['Total Received Revenue', formatMoney(paid, currency)],
            ['Total Business Expenses', formatMoney(exp, currency)],
            ['Net Business Profit', formatMoney(paid - exp, currency)],
            ['Active & Completed Orders', String(orders.filter((o) => o.status !== 'Cancelled').length)],
          ],
        };
      }
      case 'project-profit':
      default:
        return {
          headers: ['Order #', 'Project', 'Received Revenue', 'Expenses', 'Net Profit'],
          rows: orders.map((o) => {
            const recv = o.amountReceived || 0;
            const exp = o.applicableExpenses || 0;
            return [
              o.orderNumber,
              o.projectName,
              String(recv),
              String(exp),
              String(recv - exp),
            ];
          }),
        };
    }
  }, [reportType, fromDate, toDate, orders, clients, incomeTransactions, expenses, teamEarnings, currency]);

  function exportCsv() {
    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rsa-report-${reportType}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Report type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as any)}
            className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
          >
            <option value="project-profit">Project-wise Profit</option>
            <option value="monthly-income">Income Transactions</option>
            <option value="monthly-expenses">Expenses Report</option>
            <option value="marketing-expenses">Marketing Expenses</option>
            <option value="team-earnings">Team Member Earnings</option>
            <option value="outstanding">Outstanding Payments</option>
            <option value="clients">Client Financial Summary</option>
            <option value="annual-summary">Annual Financial Summary</option>
          </select>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-2.5 py-2 text-xs text-white" />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-2.5 py-2 text-xs text-white" />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#A1A1AA]/25 bg-[#141414]/90 px-4 py-2 text-xs font-medium text-white hover:border-[#E84388]/55"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-xs font-medium text-white"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#A1A1AA]/20 text-xs text-[#A1A1AA]">
            <tr>
              {headers.map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#A1A1AA]/12">
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, ci) => (
                  <td key={ci} className="px-4 py-3 font-mono text-xs text-white tabular-nums">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={headers.length} className="px-4 py-8 text-center text-xs text-[#A1A1AA]">
                  No records found for this report filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 12. USERS & PERMISSIONS, SETTINGS, ACTIVITY LOGS
// ============================================================================
export function UsersPermissionsModule({
  users,
  teamMembers,
  apiFetch,
  onReload,
}: {
  users: AuthUser[];
  teamMembers: { id: number; name: string }[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [role, setRole] = React.useState<UserRole>('Team Member');
  const [teamMemberId, setTeamMemberId] = React.useState<string>('');
  const [err, setErr] = React.useState('');

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2) {
      setErr('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErr('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErr('Password must be at least 8 characters.');
      return;
    }
    const res = await apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        name: trimmedName,
        email: trimmedEmail,
        phone: phone.trim(),
        password,
        role,
        teamMemberId: teamMemberId ? Number(teamMemberId) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not create user.');
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      await onReload();
    }
  }

  async function updateUserRole(id: number, nextRole: UserRole) {
    await apiFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    await onReload();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreateUser} className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-5">
        <h3 className="flex items-center gap-2 font-display text-base font-semibold text-white">
          <UserPlus className="h-4 w-4 text-[#F472B6]" />
          <span>Add Staff Account</span>
        </h3>
        {err && <p className="mt-2 text-xs text-red-400">{err}</p>}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-6">
          <input type="text" required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white" />
          <input type="email" required placeholder="Gmail / Email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white" />
          <input type="tel" placeholder="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white" />
          <input type="password" required minLength={8} placeholder="Password (8+ chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white" />
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-2.5 py-2 text-xs text-white">
            <option value="Super Admin">Super Admin</option>
            <option value="Admin / Manager">Admin / Manager</option>
            <option value="Finance Manager">Finance Manager</option>
            <option value="Team Member">Team Member</option>
          </select>
          <div className="flex gap-2">
            <select value={teamMemberId} onChange={(e) => setTeamMemberId(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-2 py-2 text-xs text-white">
              <option value="">Link member...</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-3 py-2 text-xs font-medium text-white shrink-0">Add</button>
          </div>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#A1A1AA]/20 text-xs text-[#A1A1AA]">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Gmail / Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#A1A1AA]/12">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium text-white">{u.name}</td>
                <td className="px-4 py-3 text-xs text-[#A1A1AA]">{u.email}</td>
                <td className="px-4 py-3 font-mono text-xs text-[#A1A1AA] tabular-nums">{u.phone || '—'}</td>
                <td className="px-4 py-3">
                  <select
                    value={u.role}
                    onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                    className="rounded border border-[#A1A1AA]/20 bg-[#141414]/90 px-2.5 py-1 text-xs text-white"
                  >
                    <option value="Super Admin">Super Admin</option>
                    <option value="Admin / Manager">Admin / Manager</option>
                    <option value="Finance Manager">Finance Manager</option>
                    <option value="Team Member">Team Member</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-xs text-emerald-400">
                  {u.isActive ? 'Active' : 'Disabled'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SettingsModule({
  settings,
  isSuperAdmin = false,
  apiFetch,
  onReload,
}: {
  settings: WebsiteSettings;
  isSuperAdmin?: boolean;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [currencySymbol, setCurrencySymbol] = React.useState(settings.currencySymbol || '৳');
  const [locationText, setLocationText] = React.useState(settings.locationText);
  const [msg, setMsg] = React.useState('');

  const [confirmReset, setConfirmReset] = React.useState(false);
  const [resetCmsToo, setResetCmsToo] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [resetMsg, setResetMsg] = React.useState('');
  const [resetErr, setResetErr] = React.useState('');

  const [dbStatus, setDbStatus] = React.useState<{
    engine: 'supabase' | 'sqlite';
    connectionNote: string;
    postgresSchemaSql: string;
    tables: Array<{ name: string; exists: boolean; rowCount: number }>;
  } | null>(null);
  const [dbLoading, setDbLoading] = React.useState(false);
  const [dbMsg, setDbMsg] = React.useState('');
  const [dbErr, setDbErr] = React.useState('');
  const [copiedSql, setCopiedSql] = React.useState(false);
  const [showSqlPreview, setShowSqlPreview] = React.useState(false);

  React.useEffect(() => {
    setCurrencySymbol(settings.currencySymbol || '৳');
    setLocationText(settings.locationText);
  }, [settings]);

  const loadDbStatus = React.useCallback(async () => {
    if (!isSuperAdmin) return;
    setDbLoading(true);
    setDbErr('');
    try {
      const res = await apiFetch('/api/admin/system/database-status');
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDbStatus(data);
      } else {
        setDbErr(data.error || 'Could not inspect database tables.');
      }
    } catch {
      setDbErr('Network error while checking database tables.');
    } finally {
      setDbLoading(false);
    }
  }, [isSuperAdmin, apiFetch]);

  React.useEffect(() => {
    void loadDbStatus();
  }, [loadDbStatus]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const res = await apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ currencySymbol, locationText }),
    });
    if (res.ok) {
      setMsg('Studio preferences saved.');
      await onReload();
    }
  }

  async function handleEnsureTables() {
    setDbErr('');
    setDbMsg('');
    setDbLoading(true);
    try {
      const res = await apiFetch('/api/admin/system/ensure-tables', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDbErr(data.error || 'Could not verify or create tables.');
      } else {
        if (data.status) setDbStatus(data.status);
        setDbMsg(
          `Verified and ensured all ${data.tablesCreatedOrVerified} required tables on ${
            data.engine === 'supabase' ? 'Supabase PostgreSQL' : 'Local SQLite'
          }.`
        );
        await onReload();
      }
    } catch {
      setDbErr('Network error while creating tables.');
    } finally {
      setDbLoading(false);
    }
  }

  async function handleCopySql() {
    if (!dbStatus?.postgresSchemaSql) return;
    try {
      await navigator.clipboard.writeText(dbStatus.postgresSchemaSql);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setShowSqlPreview(true);
    }
  }

  async function handleFactoryReset() {
    setResetErr('');
    setResetMsg('');
    setResetting(true);
    try {
      const res = await apiFetch('/api/admin/system/reset-data', {
        method: 'POST',
        body: JSON.stringify({ resetWebsiteSettings: resetCmsToo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetErr(data.error || 'Could not reset studio data.');
      } else {
        setConfirmReset(false);
        setResetMsg('All studio business data (employees, clients, orders, income, expenses, payouts, portfolio, tasks, inquiries, and meetings) has been reset to zero.');
        await onReload();
        await loadDbStatus();
      }
    } catch {
      setResetErr('Network error while resetting data.');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={save} className="max-w-xl space-y-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
        <h2 className="font-display text-lg font-semibold text-white">Studio Financial & System Settings</h2>
        <div>
          <label className="mb-1 block text-xs text-[#A1A1AA]">Currency Symbol</label>
          <input type="text" value={currencySymbol} onChange={(e) => setCurrencySymbol(e.target.value)} className="w-32 rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 font-mono text-sm text-white" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[#A1A1AA]">Studio Location Text</label>
          <input type="text" value={locationText} onChange={(e) => setLocationText(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
        </div>
        {msg && <p className="text-xs text-emerald-400">{msg}</p>}
        <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-5 py-2 text-sm font-medium text-white">
          Save Settings
        </button>
      </form>

      {isSuperAdmin && (
        <div className="space-y-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                <Database className="h-4 w-4 text-[#F472B6]" />
                <span>Database Tables & Schema (21 Required Tables)</span>
              </h3>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                {dbStatus ? dbStatus.connectionNote : 'Checking active database tables...'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={dbLoading}
                onClick={handleEnsureTables}
                className="inline-flex items-center gap-1.5 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-3.5 py-2 text-xs font-medium text-white disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${dbLoading ? 'animate-spin' : ''}`} />
                <span>Create / Verify All 21 Tables</span>
              </button>
              {dbStatus?.postgresSchemaSql && (
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#A1A1AA]/25 bg-[#141414]/90 px-3.5 py-2 text-xs font-medium text-white hover:border-[#E84388]/55"
                >
                  <Copy className="h-3.5 w-3.5 text-[#F16A4C]" />
                  <span>{copiedSql ? 'Copied Supabase SQL' : 'Copy Supabase SQL'}</span>
                </button>
              )}
            </div>
          </div>

          {dbErr && <p className="text-xs text-red-400">{dbErr}</p>}
          {dbMsg && <p className="text-xs text-emerald-400">{dbMsg}</p>}

          {dbStatus && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {dbStatus.tables.map((t) => (
                <div
                  key={t.name}
                  className="flex items-center justify-between rounded-lg border border-[#A1A1AA]/14 bg-[#141414]/90 px-3 py-2 text-xs"
                >
                  <span className="truncate font-mono text-white/90">{t.name}</span>
                  <span
                    className={`ml-2 shrink-0 font-mono text-[11px] tabular-nums ${
                      t.exists ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {t.exists ? `${t.rowCount} rows` : 'Missing'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {dbStatus?.postgresSchemaSql && (
            <div>
              <AdminActionButton
                variant="neutral"
                loadingLabel="Loading..."
                onClick={() => setShowSqlPreview((v) => !v)}
                className="px-3 py-1.5 text-xs"
              >
                {showSqlPreview ? 'Hide Supabase PostgreSQL SQL' : 'View Supabase PostgreSQL SQL Script'}
              </AdminActionButton>
              {showSqlPreview && (
                <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 p-3 font-mono text-[11px] leading-relaxed text-[#A1A1AA]">
                  {dbStatus.postgresSchemaSql}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {isSuperAdmin && (
        <div className="max-w-xl space-y-4 rounded-xl border border-red-500/30 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Factory Reset Studio Data (Zero All Records)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
              Clears all employees, clients, orders, tasks, income, expenses, payouts, distribution rules, portfolio projects, inquiries, meetings, and uploaded media so you can set everything up from zero. Your admin login stays intact.
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs text-white/90">
            <input
              type="checkbox"
              checked={resetCmsToo}
              onChange={(e) => setResetCmsToo(e.target.checked)}
            />
            <span>Also reset website copy & contact settings back to defaults</span>
          </label>

          {resetErr && <p className="text-xs text-red-400">{resetErr}</p>}
          {resetMsg && <p className="text-xs text-emerald-400">{resetMsg}</p>}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-200 hover:bg-red-500/20"
            >
              Reset All Data to Zero...
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3">
              <p className="text-xs text-red-100">
                Confirm permanent deletion of all studio records?
              </p>
              <button
                type="button"
                disabled={resetting}
                onClick={handleFactoryReset}
                className="inline-flex items-center justify-center rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-60"
              >
                {resetting ? <Spinner size="xs" label="Resetting..." /> : 'Yes, Zero Everything'}
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#A1A1AA]/25 px-3 py-1.5 text-xs text-[#A1A1AA]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AuditLogsModule({ auditLogs }: { auditLogs: AuditLogRecord[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-[#A1A1AA]/20 text-[#A1A1AA]">
          <tr>
            <th className="px-4 py-3">Timestamp</th>
            <th className="px-4 py-3">Actor</th>
            <th className="px-4 py-3">Action</th>
            <th className="px-4 py-3">Entity</th>
            <th className="px-4 py-3">Details</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#A1A1AA]/12">
          {auditLogs.map((log) => (
            <tr key={log.id}>
              <td className="px-4 py-2.5 font-mono text-[#A1A1AA] tabular-nums">{log.createdAt}</td>
              <td className="px-4 py-2.5 text-white">
                {log.actorEmail} <span className="text-[#A1A1AA]">({log.actorRole})</span>
              </td>
              <td className="px-4 py-2.5 font-mono text-[#F472B6]">{log.action}</td>
              <td className="px-4 py-2.5 text-white">
                {log.entityType} #{log.entityId}
              </td>
              <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[#A1A1AA]">
                {JSON.stringify(log.details)}
              </td>
            </tr>
          ))}
          {auditLogs.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-8 text-center text-[#A1A1AA]">
                No activity logs recorded yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
