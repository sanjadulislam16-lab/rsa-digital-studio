import React from 'react';
import {
  CheckCircle2,
  Edit3,
  Globe,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  EmployeeVisitLogRecord,
  TeamMember,
  VisitorLogRecord,
} from '../../types/studio';
import { Spinner } from '../common/LoadingSpinner';
import { AdminActionButton } from './AdminMotionPrimitives';

export function VisitorsTrackingModule({
  user,
  teamMembers,
  employeeVisitLogs,
  visitorLogs,
  apiFetch,
  onReload,
}: {
  user: AuthUser;
  teamMembers: TeamMember[];
  employeeVisitLogs: EmployeeVisitLogRecord[];
  visitorLogs: VisitorLogRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canManageAll = user.role === 'Super Admin' || user.role === 'Admin / Manager';

  const [tab, setTab] = React.useState<'employees' | 'visitors'>('employees');
  const [search, setSearch] = React.useState('');

  // Employee visit manual input state
  const [selectedMemberId, setSelectedMemberId] = React.useState<string>('');
  const [empName, setEmpName] = React.useState(canManageAll ? '' : user.name);
  const [empEmail, setEmpEmail] = React.useState(canManageAll ? '' : user.email);
  const [empPhone, setEmpPhone] = React.useState(canManageAll ? '' : user.phone || '');
  const [empRole, setEmpRole] = React.useState<string>(canManageAll ? 'Team Member' : user.role);
  const [empSection, setEmpSection] = React.useState('Office / Admin Portal');
  const [empNotes, setEmpNotes] = React.useState('');
  const [empSaving, setEmpSaving] = React.useState(false);
  const [empError, setEmpError] = React.useState('');
  const [empSuccess, setEmpSuccess] = React.useState('');

  // Visitor manual add/edit modal state
  const [visitorTypeFilter, setVisitorTypeFilter] = React.useState('All');
  const [showVisitorModal, setShowVisitorModal] = React.useState(false);
  const [editingVisitor, setEditingVisitor] = React.useState<VisitorLogRecord | null>(null);
  const [visName, setVisName] = React.useState('');
  const [visEmail, setVisEmail] = React.useState('');
  const [visPhone, setVisPhone] = React.useState('');
  const [visCompany, setVisCompany] = React.useState('');
  const [visType, setVisType] = React.useState('Manual Entry');
  const [visSourcePage, setVisSourcePage] = React.useState('/');
  const [visNotes, setVisNotes] = React.useState('');
  const [visSaving, setVisSaving] = React.useState(false);
  const [visError, setVisError] = React.useState('');

  function handleSelectTeamMember(idStr: string) {
    setSelectedMemberId(idStr);
    if (!idStr) return;
    const found = teamMembers.find((m) => m.id === Number(idStr));
    if (found) {
      setEmpName(found.name);
      setEmpEmail(found.email || '');
      setEmpPhone(found.phone || found.whatsapp || '');
      setEmpRole(found.designation || 'Team Member');
    }
  }

  async function handleRecordEmployeeVisit(e: React.FormEvent) {
    e.preventDefault();
    setEmpError('');
    setEmpSuccess('');
    if (empName.trim().length < 2) {
      setEmpError('Employee name must be at least 2 characters.');
      return;
    }
    setEmpSaving(true);
    try {
      const res = await apiFetch('/api/admin/employee-visits', {
        method: 'POST',
        body: JSON.stringify({
          teamMemberId: selectedMemberId ? Number(selectedMemberId) : null,
          employeeName: empName.trim(),
          email: empEmail.trim(),
          phone: empPhone.trim(),
          role: empRole.trim() || 'Team Member',
          visitSource: 'Manual Check-in',
          visitedSection: empSection.trim() || 'Office / Portal',
          notes: empNotes.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEmpError(data.error || 'Could not save employee visit.');
      } else {
        setEmpSuccess('Employee visit, Gmail, and phone saved to database.');
        if (canManageAll) {
          setSelectedMemberId('');
          setEmpName('');
          setEmpEmail('');
          setEmpPhone('');
        }
        setEmpNotes('');
        await onReload();
      }
    } catch {
      setEmpError('Network error while saving employee visit.');
    } finally {
      setEmpSaving(false);
    }
  }

  async function handleDeleteEmployeeVisit(id: number) {
    const res = await apiFetch(`/api/admin/employee-visits/${id}`, { method: 'DELETE' });
    if (res.ok) await onReload();
  }

  function openNewVisitorModal() {
    setEditingVisitor(null);
    setVisName('');
    setVisEmail('');
    setVisPhone('');
    setVisCompany('');
    setVisType('Manual Entry');
    setVisSourcePage('/');
    setVisNotes('');
    setVisError('');
    setShowVisitorModal(true);
  }

  function openEditVisitorModal(v: VisitorLogRecord) {
    setEditingVisitor(v);
    setVisName(v.fullName || '');
    setVisEmail(v.email || '');
    setVisPhone(v.phone || '');
    setVisCompany(v.companyName || '');
    setVisType(v.visitorType || 'Manual Entry');
    setVisSourcePage(v.sourcePage || '/');
    setVisNotes(v.notes || '');
    setVisError('');
    setShowVisitorModal(true);
  }

  async function handleSaveVisitor(e: React.FormEvent) {
    e.preventDefault();
    setVisError('');
    if (visName.trim().length < 2) {
      setVisError('Visitor name must be at least 2 characters.');
      return;
    }
    setVisSaving(true);
    try {
      const payload = {
        fullName: visName.trim(),
        email: visEmail.trim(),
        phone: visPhone.trim(),
        companyName: visCompany.trim(),
        visitorType: visType,
        sourcePage: visSourcePage.trim() || '/',
        notes: visNotes.trim(),
      };
      const res = editingVisitor
        ? await apiFetch(`/api/admin/visitors/${editingVisitor.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await apiFetch('/api/admin/visitors', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setVisError(data.error || 'Could not save visitor record.');
      } else {
        setShowVisitorModal(false);
        await onReload();
      }
    } catch {
      setVisError('Network error while saving visitor.');
    } finally {
      setVisSaving(false);
    }
  }

  async function handleDeleteVisitor(id: number) {
    const res = await apiFetch(`/api/admin/visitors/${id}`, { method: 'DELETE' });
    if (res.ok) await onReload();
  }

  const filteredEmployeeVisits = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employeeVisitLogs;
    return employeeVisitLogs.filter(
      (ev) =>
        ev.employeeName.toLowerCase().includes(q) ||
        ev.email.toLowerCase().includes(q) ||
        ev.phone.toLowerCase().includes(q) ||
        ev.role.toLowerCase().includes(q) ||
        ev.visitedSection.toLowerCase().includes(q)
    );
  }, [employeeVisitLogs, search]);

  const filteredVisitors = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return visitorLogs.filter((v) => {
      if (visitorTypeFilter !== 'All' && v.visitorType !== visitorTypeFilter) return false;
      if (!q) return true;
      return (
        v.fullName.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q) ||
        v.companyName.toLowerCase().includes(q) ||
        v.sourcePage.toLowerCase().includes(q) ||
        v.notes.toLowerCase().includes(q)
      );
    });
  }, [visitorLogs, visitorTypeFilter, search]);

  const contactsCapturedCount = visitorLogs.filter((v) => v.email || v.phone).length;
  const employeeContactCount = employeeVisitLogs.filter((ev) => ev.email || ev.phone).length;

  return (
    <div className="space-y-6">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-4">
          <p className="text-xs text-[#A1A1AA]">Employee Visits Logged</p>
          <p className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
            {employeeVisitLogs.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-4">
          <p className="text-xs text-[#A1A1AA]">Employee Visits w/ Gmail or Phone</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#F16A4C] tabular-nums">
            {employeeContactCount}
          </p>
        </div>
        {canManageAll && (
          <>
            <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-4">
              <p className="text-xs text-[#A1A1AA]">Total Website Visitors Tracked</p>
              <p className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                {visitorLogs.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-4">
              <p className="text-xs text-[#A1A1AA]">Visitors w/ Gmail or Number</p>
              <p className="mt-1 font-display text-2xl font-semibold text-emerald-400 tabular-nums">
                {contactsCapturedCount}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-1">
          <button
            type="button"
            onClick={() => setTab('employees')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              tab === 'employees'
                ? 'rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] text-white'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Employee Visits ({employeeVisitLogs.length})</span>
          </button>
          {canManageAll && (
            <button
              type="button"
              onClick={() => setTab('visitors')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                tab === 'visitors'
                  ? 'rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Website Visitors & Leads ({visitorLogs.length})</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A1A1AA]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, Gmail, phone..."
              className="w-64 rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl py-2 pl-9 pr-3 text-xs text-white focus:border-[#E84388] focus:outline-none"
            />
          </div>

          {canManageAll && tab === 'visitors' && (
            <AdminActionButton
              variant="primary"
              loadingLabel="Opening..."
              onClick={openNewVisitorModal}
              className="px-4 py-2 text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>Add Visitor Contact</span>
            </AdminActionButton>
          )}
        </div>
      </div>

      {/* TAB 1: EMPLOYEE VISITS */}
      {tab === 'employees' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRecordEmployeeVisit}
            className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#A1A1AA]/20 pb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Record Employee Visit / Check-in
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  All logins and admin portal visits are captured automatically, and you can also record any employee visit with their Gmail & phone number here.
                </p>
              </div>
              {empSuccess && (
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{empSuccess}</span>
                </span>
              )}
            </div>

            {empError && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {empError}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              {canManageAll && teamMembers.length > 0 && (
                <select
                  aria-label="Select existing employee"
                  value={selectedMemberId}
                  onChange={(e) => handleSelectTeamMember(e.target.value)}
                  className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white"
                >
                  <option value="">Select Employee (optional)...</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.designation})
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                required
                minLength={2}
                disabled={!canManageAll}
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="Employee Name *"
                className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white disabled:opacity-70"
              />
              <input
                type="email"
                value={empEmail}
                onChange={(e) => setEmpEmail(e.target.value)}
                placeholder="Gmail / Email"
                className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white"
              />
              <input
                type="tel"
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="Phone / WhatsApp Number"
                className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={empSection}
                onChange={(e) => setEmpSection(e.target.value)}
                placeholder="Section / Location"
                className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={empSaving}
                className="rsa-cta-gradient inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-white disabled:opacity-60"
              >
                {empSaving ? <Spinner size="xs" label="Saving..." /> : 'Save Visit'}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                disabled={!canManageAll}
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value)}
                placeholder="Role / Designation"
                className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white disabled:opacity-70"
              />
              <input
                type="text"
                value={empNotes}
                onChange={(e) => setEmpNotes(e.target.value)}
                placeholder="Visit notes (optional)"
                className="rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white"
              />
            </div>
          </form>

          <div className="overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#A1A1AA]/20 text-[#A1A1AA]">
                <tr>
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Gmail / Email</th>
                  <th className="px-4 py-3 font-medium">Phone Number</th>
                  <th className="px-4 py-3 font-medium">Source & Section</th>
                  <th className="px-4 py-3 font-medium">Device / IP</th>
                  <th className="px-4 py-3 font-medium">Visited At</th>
                  {canManageAll && <th className="px-4 py-3 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A1A1AA]/12">
                {filteredEmployeeVisits.map((ev) => (
                  <tr key={ev.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{ev.employeeName}</p>
                      <p className="text-[11px] text-[#F472B6]">{ev.role || 'Staff'}</p>
                    </td>
                    <td className="px-4 py-3 text-[#A1A1AA]">
                      {ev.email ? (
                        <span className="inline-flex items-center gap-1.5 text-white/90">
                          <Mail className="h-3 w-3 text-[#F16A4C]" />
                          <span>{ev.email}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-white/90 tabular-nums">
                      {ev.phone ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-emerald-400" />
                          <span>{ev.phone}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-white">{ev.visitSource}</p>
                      <p className="text-[11px] text-[#A1A1AA]">
                        {ev.visitedSection} {ev.notes ? `· ${ev.notes}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#A1A1AA]">
                      <p>{ev.deviceInfo || 'Browser'}</p>
                      <p className="font-mono text-[11px]">{ev.ipAddress || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#A1A1AA] tabular-nums">
                      {ev.visitedAt.replace('T', ' ').slice(0, 19)}
                    </td>
                    {canManageAll && (
                      <td className="px-4 py-3 text-right">
                        <AdminActionButton
                          variant="danger"
                          ariaLabel={`Delete visit log ${ev.id}`}
                          loadingLabel="Deleting..."
                          onClick={() => handleDeleteEmployeeVisit(ev.id)}
                          className="px-2.5 py-1.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </AdminActionButton>
                      </td>
                    )}
                  </tr>
                ))}
                {filteredEmployeeVisits.length === 0 && (
                  <tr>
                    <td
                      colSpan={canManageAll ? 7 : 6}
                      className="px-4 py-8 text-center text-xs text-[#A1A1AA]"
                    >
                      No employee visits recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: WEBSITE VISITORS & LEADS */}
      {canManageAll && tab === 'visitors' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              'All',
              'Website Visitor',
              'Callback Request',
              'Inquiry Lead',
              'Feedback Submitter',
              'Manual Entry',
            ].map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setVisitorTypeFilter(kind)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  visitorTypeFilter === kind
                    ? 'border-[#E84388] bg-[#E84388]/20 text-white'
                    : 'border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl text-[#A1A1AA] hover:text-white'
                }`}
              >
                {kind}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#A1A1AA]/20 text-[#A1A1AA]">
                <tr>
                  <th className="px-4 py-3 font-medium">Visitor / Company</th>
                  <th className="px-4 py-3 font-medium">Gmail / Email</th>
                  <th className="px-4 py-3 font-medium">Phone / WhatsApp</th>
                  <th className="px-4 py-3 font-medium">Type & Page</th>
                  <th className="px-4 py-3 text-right font-medium">Visits</th>
                  <th className="px-4 py-3 font-medium">Device & IP</th>
                  <th className="px-4 py-3 font-medium">Last Visit</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A1A1AA]/12">
                {filteredVisitors.map((v) => (
                  <tr key={v.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">
                        {v.fullName || 'Anonymous Visitor'}
                      </p>
                      <p className="text-[11px] text-[#A1A1AA]">
                        {v.companyName || v.notes || 'Public browsing session'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-white/90">{v.email || '—'}</td>
                    <td className="px-4 py-3 font-mono text-white/90 tabular-nums">
                      {v.phone || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[#F16A4C]">{v.visitorType}</p>
                      <p className="font-mono text-[11px] text-[#A1A1AA]">{v.sourcePage || '/'}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-white tabular-nums">
                      {v.visitCount}
                    </td>
                    <td className="px-4 py-3 text-[#A1A1AA]">
                      <p>
                        {[v.deviceType, v.browserInfo].filter(Boolean).join(' · ') || 'Browser'}
                      </p>
                      <p className="font-mono text-[11px]">{v.ipAddress || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#A1A1AA] tabular-nums">
                      {v.lastVisitedAt.replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <AdminActionButton
                          variant="edit"
                          ariaLabel={`Edit visitor ${v.id}`}
                          loadingLabel="Wait..."
                          onClick={() => openEditVisitorModal(v)}
                          className="px-2.5 py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </AdminActionButton>
                        <AdminActionButton
                          variant="danger"
                          ariaLabel={`Delete visitor ${v.id}`}
                          loadingLabel="Deleting..."
                          onClick={() => handleDeleteVisitor(v.id)}
                          className="px-2.5 py-1.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </AdminActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredVisitors.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-xs text-[#A1A1AA]">
                      No visitor records match this filter yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showVisitorModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {editingVisitor ? 'Update Visitor Contact' : 'Add Visitor Contact'}
              </h3>
              <button
                type="button"
                onClick={() => setShowVisitorModal(false)}
                className="text-[#A1A1AA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveVisitor} className="mt-4 space-y-3">
              {visError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {visError}
                </div>
              )}
              <input
                type="text"
                required
                minLength={2}
                value={visName}
                onChange={(e) => setVisName(e.target.value)}
                placeholder="Full Name *"
                className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="email"
                  value={visEmail}
                  onChange={(e) => setVisEmail(e.target.value)}
                  placeholder="Gmail / Email"
                  className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                />
                <input
                  type="tel"
                  value={visPhone}
                  onChange={(e) => setVisPhone(e.target.value)}
                  placeholder="Phone / WhatsApp Number"
                  className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={visCompany}
                  onChange={(e) => setVisCompany(e.target.value)}
                  placeholder="Company / Brand"
                  className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                />
                <select
                  value={visType}
                  onChange={(e) => setVisType(e.target.value)}
                  className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                >
                  <option value="Manual Entry">Manual Entry</option>
                  <option value="Callback Request">Callback Request</option>
                  <option value="Inquiry Lead">Inquiry Lead</option>
                  <option value="Website Visitor">Website Visitor</option>
                  <option value="Feedback Submitter">Feedback Submitter</option>
                </select>
              </div>
              <input
                type="text"
                value={visSourcePage}
                onChange={(e) => setVisSourcePage(e.target.value)}
                placeholder="Source Page (e.g. / or /#contact)"
                className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
              />
              <textarea
                rows={3}
                value={visNotes}
                onChange={(e) => setVisNotes(e.target.value)}
                placeholder="Notes or follow-up details"
                className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVisitorModal(false)}
                  className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={visSaving}
                  className="rsa-cta-gradient inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {visSaving ? <Spinner size="xs" label="Saving..." /> : 'Save Visitor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
