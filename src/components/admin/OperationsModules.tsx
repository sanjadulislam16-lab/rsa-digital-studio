import React from 'react';
import { Check, ChevronDown, Edit3, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import type {
  AuthUser,
  ClientRecord,
  OrderRecord,
  OrderStatus,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  TeamMember,
} from '../../types/studio';
import { formatMoney } from './OverviewModule';
import { Spinner } from '../common/LoadingSpinner';

const ORDER_STATUSES: OrderStatus[] = [
  'New',
  'Pending',
  'In Progress',
  'Under Review',
  'Completed',
  'Cancelled',
];

const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed'];
const QUICK_ORDER_AMOUNTS = [10000, 25000, 50000, 100000];

// ============================================================================
// 1. ORDERS & PROJECTS + TASKS WORKFLOW
// ============================================================================
export function OrdersModule({
  user,
  currency,
  orders,
  clients,
  teamMembers,
  tasks,
  apiFetch,
  onReload,
}: {
  user: AuthUser;
  currency: string;
  orders: OrderRecord[];
  clients: ClientRecord[];
  teamMembers: TeamMember[];
  tasks: TaskRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('All');
  const [showCreate, setShowCreate] = React.useState(false);
  const [editingOrder, setEditingOrder] = React.useState<OrderRecord | null>(null);
  const [activeOrderTasks, setActiveOrderTasks] = React.useState<OrderRecord | null>(null);

  // Order form state
  const [clientMode, setClientMode] = React.useState<'existing' | 'new'>(() =>
    clients.length === 0 ? 'new' : 'existing'
  );
  const [clientId, setClientId] = React.useState<number>(clients[0]?.id || 0);
  const [newClientName, setNewClientName] = React.useState('');
  const [newClientEmail, setNewClientEmail] = React.useState('');
  const [newClientPhone, setNewClientPhone] = React.useState('');
  const [showAdvancedFields, setShowAdvancedFields] = React.useState(false);

  const [serviceCategory, setServiceCategory] = React.useState('Full-Stack Web Development');
  const [projectName, setProjectName] = React.useState('');
  const [projectDescription, setProjectDescription] = React.useState('');
  const [orderDate, setOrderDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [deliveryDate, setDeliveryDate] = React.useState('');
  const [agreedAmount, setAgreedAmount] = React.useState('25000');
  const [assignedMemberIds, setAssignedMemberIds] = React.useState<number[]>([]);
  const [status, setStatus] = React.useState<OrderStatus>('New');
  const [internalNotes, setInternalNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  // Task creation state
  const [taskTitle, setTaskTitle] = React.useState('');
  const [taskMemberId, setTaskMemberId] = React.useState<number | ''>('');
  const [taskDeadline, setTaskDeadline] = React.useState('');
  const [taskPriority, setTaskPriority] = React.useState<TaskPriority>('Medium');

  const canManageOrders = user.role === 'Super Admin' || user.role === 'Admin / Manager';
  const canDeleteOrder = user.role === 'Super Admin';
  const canViewFinance = user.role === 'Super Admin' || user.role === 'Finance Manager' || user.role === 'Admin / Manager';

  React.useEffect(() => {
    if (clients.length > 0 && !clients.some((c) => c.id === clientId)) {
      setClientId(clients[0].id);
    }
  }, [clients, clientId]);

  const filtered = React.useMemo(() => {
    return orders.filter((o) => {
      const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.projectName.toLowerCase().includes(q) ||
        (o.clientName || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, statusFilter, search]);

  const orderTotals = React.useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
    const totalAgreed = activeOrders.reduce((sum, o) => sum + Number(o.agreedAmount || 0), 0);
    const totalReceived = activeOrders.reduce((sum, o) => sum + Number(o.amountReceived || 0), 0);
    const totalDue = Math.max(0, totalAgreed - totalReceived);
    return { count: activeOrders.length, totalAgreed, totalReceived, totalDue };
  }, [orders]);

  function openNewOrderModal() {
    setEditingOrder(null);
    setClientMode(clients.length === 0 ? 'new' : 'existing');
    setClientId(clients[0]?.id || 0);
    setNewClientName('');
    setNewClientEmail('');
    setNewClientPhone('');
    setShowAdvancedFields(false);
    setServiceCategory('Full-Stack Web Development');
    setProjectName('');
    setProjectDescription('');
    setOrderDate(new Date().toISOString().slice(0, 10));
    setDeliveryDate('');
    setAgreedAmount('25000');
    setAssignedMemberIds(teamMembers.map((m) => m.id));
    setStatus('New');
    setInternalNotes('');
    setError('');
    setShowCreate(true);
  }

  function openEditOrderModal(o: OrderRecord) {
    setEditingOrder(o);
    setClientMode('existing');
    setClientId(o.clientId);
    setShowAdvancedFields(true);
    setServiceCategory(o.serviceCategory);
    setProjectName(o.projectName);
    setProjectDescription(o.projectDescription);
    setOrderDate(o.orderDate);
    setDeliveryDate(o.deliveryDate);
    setAgreedAmount(String(o.agreedAmount));
    setAssignedMemberIds(o.assignedMemberIds || []);
    setStatus(o.status);
    setInternalNotes(o.internalNotes);
    setError('');
    setShowCreate(true);
  }

  async function handleSaveOrder(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    let resolvedClientId = Number(clientId || clients[0]?.id || 0);
    const trimmedProjectName = projectName.trim();
    const numericAmount = Number(agreedAmount);

    if (trimmedProjectName.length < 2) {
      setError('Project name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      setError('Enter a valid agreed amount (0 or greater).');
      return;
    }
    if (!orderDate || orderDate.trim().length < 4) {
      setError('Please select an order date.');
      return;
    }

    if (!editingOrder && clientMode === 'new') {
      const cName = newClientName.trim();
      const cEmail = newClientEmail.trim();
      if (cName.length < 2) {
        setError('Please enter the new client name (at least 2 characters).');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cEmail)) {
        setError('Please enter a valid email address for the new client.');
        return;
      }
    } else if (!Number.isInteger(resolvedClientId) || resolvedClientId <= 0) {
      setError('Please select an existing client or switch to "+ New Client".');
      return;
    }

    setSaving(true);
    try {
      if (!editingOrder && clientMode === 'new') {
        const clientRes = await apiFetch('/api/admin/clients', {
          method: 'POST',
          body: JSON.stringify({
            name: newClientName.trim(),
            email: newClientEmail.trim(),
            phone: newClientPhone.trim(),
            whatsapp: newClientPhone.trim(),
            companyName: '',
            notes: 'Created inline from Orders',
          }),
        });
        const clientData = await clientRes.json().catch(() => ({}));
        if (!clientRes.ok || !clientData.id) {
          setError(clientData.error || 'Could not create the new client.');
          return;
        }
        resolvedClientId = Number(clientData.id);
      }

      const payload = {
        clientId: resolvedClientId,
        serviceCategory: serviceCategory.trim(),
        projectName: trimmedProjectName,
        projectDescription: projectDescription.trim(),
        orderDate,
        deliveryDate,
        agreedAmount: numericAmount,
        assignedMemberIds,
        status,
        internalNotes: internalNotes.trim(),
      };
      const res = editingOrder
        ? await apiFetch(`/api/admin/orders/${editingOrder.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await apiFetch('/api/admin/orders', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save order.');
      } else {
        setShowCreate(false);
        await onReload();
      }
    } catch {
      setError('Failed to save order.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteOrder(orderId: number) {
    const res = await apiFetch(`/api/admin/orders/${orderId}`, { method: 'DELETE' });
    if (res.ok) await onReload();
  }

  async function handleQuickStatusChange(orderId: number, nextStatus: OrderStatus) {
    const res = await apiFetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) await onReload();
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrderTasks || taskTitle.trim().length < 2) return;
    const res = await apiFetch('/api/admin/tasks', {
      method: 'POST',
      body: JSON.stringify({
        orderId: activeOrderTasks.id,
        title: taskTitle.trim(),
        assignedMemberId: taskMemberId ? Number(taskMemberId) : null,
        deadline: taskDeadline,
        priority: taskPriority,
        status: 'To Do',
      }),
    });
    if (res.ok) {
      setTaskTitle('');
      setTaskDeadline('');
      await onReload();
    }
  }

  async function handleTaskStatusUpdate(taskId: number, nextStatus: TaskStatus) {
    const res = await apiFetch(`/api/admin/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) await onReload();
  }

  return (
    <div className="space-y-6">
      {/* Easy Overview Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl">
          <p className="text-xs text-[#A1A1AA]">Active / Total Orders</p>
          <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
            {orderTotals.count} <span className="text-sm font-normal text-[#A1A1AA]">/ {orders.length}</span>
          </p>
        </div>
        {canViewFinance && (
          <>
            <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl">
              <p className="text-xs text-[#A1A1AA]">Total Project Deal Value</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#F472B6] tabular-nums">
                {formatMoney(orderTotals.totalAgreed, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl">
              <p className="text-xs text-[#A1A1AA]">Remaining Client Due</p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-400 tabular-nums">
                {formatMoney(orderTotals.totalDue, currency)}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Plain-Language Flow Guide */}
      <div className="rounded-xl border border-[#E84388]/35 bg-[#E84388]/[0.09] px-4 py-3 text-xs text-[#D4D4D8]">
        <span className="font-semibold text-[#F472B6]">Quick Guide:</span> 1. Create an order and client directly here → 2. Record received payments in <span className="font-semibold text-white">Income Management</span> → 3. Net profit splits automatically calculate in <span className="font-semibold text-white">Revenue Distribution</span>.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A1A1AA]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, project, client..."
              className="w-64 rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl py-2 pl-9 pr-3 text-sm text-white focus:border-[#E84388] focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter orders by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl px-3 py-2 text-sm text-white focus:border-[#E84388] focus:outline-none"
          >
            <option value="All">All Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {canManageOrders && (
          <button
            type="button"
            onClick={openNewOrderModal}
            className="inline-flex items-center gap-2 rounded-full rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Create Order</span>
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#A1A1AA]/20 text-xs text-[#A1A1AA]">
            <tr>
              <th className="px-4 py-3 font-medium">Order #</th>
              <th className="px-4 py-3 font-medium">Project & Client</th>
              <th className="px-4 py-3 font-medium">Service</th>
              {canViewFinance && (
                <>
                  <th className="px-4 py-3 text-right font-medium">Agreed</th>
                  <th className="px-4 py-3 text-right font-medium">Received</th>
                  <th className="px-4 py-3 text-right font-medium">Balance Due</th>
                </>
              )}
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#A1A1AA]/12">
            {filtered.map((o) => (
              <tr key={o.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-3 font-mono text-xs text-[#F472B6] tabular-nums">
                  {o.orderNumber}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{o.projectName}</p>
                  <p className="text-xs text-[#A1A1AA]">
                    {o.clientName} {o.clientCompany ? `· ${o.clientCompany}` : ''}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs text-[#A1A1AA]">{o.serviceCategory}</td>
                {canViewFinance && (
                  <>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white tabular-nums">
                      {formatMoney(o.agreedAmount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-emerald-400 tabular-nums">
                      {formatMoney(o.amountReceived || 0, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-amber-400 tabular-nums">
                      {formatMoney(o.remainingBalance || 0, currency)}
                    </td>
                  </>
                )}
                <td className="px-4 py-3">
                  {canManageOrders ? (
                    <select
                      aria-label={`Order status for ${o.orderNumber}`}
                      value={o.status}
                      onChange={(e) => handleQuickStatusChange(o.id, e.target.value as OrderStatus)}
                      className="rounded-md border border-[#A1A1AA]/20 bg-[#141414]/90 px-2.5 py-1 text-xs text-white"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-white">{o.status}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveOrderTasks(o)}
                      className="rounded-md border border-[#A1A1AA]/20 px-2.5 py-1 text-xs text-white hover:border-[#E84388]/55"
                    >
                      Tasks ({tasks.filter((t) => t.orderId === o.id).length})
                    </button>
                    {canManageOrders && (
                      <button
                        type="button"
                        aria-label={`Edit ${o.orderNumber}`}
                        onClick={() => openEditOrderModal(o)}
                        className="rounded-md border border-[#A1A1AA]/20 p-1.5 text-[#A1A1AA] hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDeleteOrder && (
                      <button
                        type="button"
                        aria-label={`Delete ${o.orderNumber}`}
                        onClick={() => handleDeleteOrder(o.id)}
                        className="rounded-md border border-[#A1A1AA]/20 p-1.5 text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-[#A1A1AA]">
                  No orders yet. Click &ldquo;Create Order&rdquo; above to add your first project.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Order Modal (Streamlined & Easy) */}
      {showCreate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/95 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  {editingOrder ? `Edit Order ${editingOrder.orderNumber}` : 'Create New Order (Quick Setup)'}
                </h3>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Just pick or add a client, enter the project name &amp; price — you&apos;re done.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close order modal"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-[#A1A1AA]/20 p-2 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveOrder} className="mt-5 space-y-4">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                  {error}
                </div>
              )}

              {/* Step 1: Client (Existing OR Quick Inline New Client) */}
              <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#141414]/70 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">1. Client Details *</span>
                  {!editingOrder && (
                    <div className="flex rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setClientMode('existing')}
                        disabled={clients.length === 0}
                        className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                          clientMode === 'existing'
                            ? 'rsa-cta-gradient text-white'
                            : 'text-[#A1A1AA] disabled:opacity-40'
                        }`}
                      >
                        Existing Client ({clients.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setClientMode('new')}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                          clientMode === 'new' ? 'rsa-cta-gradient text-white' : 'text-[#A1A1AA]'
                        }`}
                      >
                        <UserPlus className="h-3 w-3" />
                        <span>New Client</span>
                      </button>
                    </div>
                  )}
                </div>

                {editingOrder || clientMode === 'existing' ? (
                  <select
                    required
                    value={clientId}
                    onChange={(e) => setClientId(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white focus:border-[#E84388] focus:outline-none"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.companyName ? `(${c.companyName})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      placeholder="Client Name *"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white focus:border-[#E84388] focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Client Email *"
                      value={newClientEmail}
                      onChange={(e) => setNewClientEmail(e.target.value)}
                      className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white focus:border-[#E84388] focus:outline-none"
                    />
                    <input
                      type="tel"
                      placeholder="Phone / WhatsApp"
                      value={newClientPhone}
                      onChange={(e) => setNewClientPhone(e.target.value)}
                      className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs text-white focus:border-[#E84388] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Step 2: Essential Project & Price */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[#A1A1AA]">Project Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Brand Website Redesign"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white focus:border-[#E84388] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#A1A1AA]">Service Category *</label>
                  <select
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white focus:border-[#E84388] focus:outline-none"
                  >
                    <option value="Digital Marketing">Digital Marketing</option>
                    <option value="Graphics Design">Graphics Design</option>
                    <option value="Video Editing & Motion Graphics">Video Editing & Motion Graphics</option>
                    <option value="Full-Stack Web Development">Full-Stack Web Development</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[#A1A1AA]">Agreed Price ({currency}) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={agreedAmount}
                    onChange={(e) => setAgreedAmount(e.target.value)}
                    className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 font-mono text-sm text-white focus:border-[#E84388] focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {QUICK_ORDER_AMOUNTS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAgreedAmount(String(preset))}
                        className="rounded border border-[#A1A1AA]/20 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-[#D4D4D8] hover:border-[#E84388]/55 hover:text-white"
                      >
                        {currency}{preset >= 1000 ? `${preset / 1000}k` : preset}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-[#A1A1AA]">Order Date *</label>
                    <input
                      type="date"
                      required
                      value={orderDate}
                      onChange={(e) => setOrderDate(e.target.value)}
                      className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-2.5 py-2 text-xs text-white focus:border-[#E84388] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#A1A1AA]">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as OrderStatus)}
                      className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-2.5 py-2 text-xs text-white focus:border-[#E84388] focus:outline-none"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Optional / Advanced Accordion */}
              <div className="border-t border-[#A1A1AA]/20 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdvancedFields((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F472B6] hover:text-white"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${showAdvancedFields ? 'rotate-180' : ''}`}
                  />
                  <span>{showAdvancedFields ? 'Hide Optional Details' : 'Add Optional Details (Deadline, Team, Notes)'}</span>
                </button>

                {showAdvancedFields && (
                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#A1A1AA]">Project Description</label>
                      <textarea
                        rows={2}
                        value={projectDescription}
                        onChange={(e) => setProjectDescription(e.target.value)}
                        className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-[#A1A1AA]">Delivery Date</label>
                        <input
                          type="date"
                          value={deliveryDate}
                          onChange={(e) => setDeliveryDate(e.target.value)}
                          className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-[#A1A1AA]">Internal Notes</label>
                        <input
                          type="text"
                          value={internalNotes}
                          onChange={(e) => setInternalNotes(e.target.value)}
                          className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#A1A1AA]">Assigned Team Members</label>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {teamMembers.length === 0 && (
                          <span className="text-xs text-[#A1A1AA]">
                            No employees added yet (you can assign later).
                          </span>
                        )}
                        {teamMembers.map((m) => {
                          const active = assignedMemberIds.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setAssignedMemberIds((prev) =>
                                  active ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs ${
                                active
                                  ? 'border-[#E84388] bg-[#E84388]/20 text-white'
                                  : 'border-[#A1A1AA]/20 text-[#A1A1AA]'
                              }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                              <span>{m.name.split(' ')[0]}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rsa-cta-gradient inline-flex items-center justify-center px-6 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saving ? (
                    <Spinner size="xs" label="Saving..." />
                  ) : editingOrder ? (
                    'Save Changes'
                  ) : (
                    'Create Order'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project Tasks Drawer Modal */}
      {activeOrderTasks && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-4">
              <div>
                <p className="font-mono text-xs text-[#F472B6]">{activeOrderTasks.orderNumber}</p>
                <h3 className="font-display text-lg font-semibold text-white">
                  {activeOrderTasks.projectName} — Tasks & Workflow
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close tasks modal"
                onClick={() => setActiveOrderTasks(null)}
                className="rounded-lg border border-[#A1A1AA]/20 p-2 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {canManageOrders && (
              <form
                onSubmit={handleCreateTask}
                className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#A1A1AA]/20 bg-[#141414]/90 p-4 sm:grid-cols-4"
              >
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="New task title..."
                  className="rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl px-3 py-2 text-xs text-white sm:col-span-2"
                />
                <select
                  value={taskMemberId}
                  onChange={(e) => setTaskMemberId(e.target.value ? Number(e.target.value) : '')}
                  className="rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl px-2.5 py-2 text-xs text-white"
                >
                  <option value="">Assign member...</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl px-2 py-2 text-xs text-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-3 py-2 text-xs font-medium text-white shrink-0"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            <div className="mt-4 space-y-2.5">
              {tasks
                .filter((t) => t.orderId === activeOrderTasks.id)
                .map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A1A1AA]/20 bg-[#141414]/75 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{t.title}</p>
                      <p className="mt-0.5 text-xs text-[#A1A1AA]">
                        {t.assignedMemberName} · Priority: {t.priority}{' '}
                        {t.deadline ? `· Due ${t.deadline}` : ''}
                      </p>
                    </div>
                    <select
                      aria-label={`Task status for ${t.title}`}
                      value={t.status}
                      onChange={(e) => handleTaskStatusUpdate(t.id, e.target.value as TaskStatus)}
                      className="rounded-md border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl px-2.5 py-1 text-xs text-white"
                    >
                      {TASK_STATUSES.map((ts) => (
                        <option key={ts} value={ts}>
                          {ts}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              {tasks.filter((t) => t.orderId === activeOrderTasks.id).length === 0 && (
                <p className="py-6 text-center text-sm text-[#A1A1AA]">
                  No tasks logged for this order yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. CLIENT MANAGEMENT
// ============================================================================
export function ClientsModule({
  currency,
  clients,
  orders,
  apiFetch,
  onReload,
}: {
  currency: string;
  clients: ClientRecord[];
  orders: OrderRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [search, setSearch] = React.useState('');
  const [showAdd, setShowAdd] = React.useState(false);
  const [editingClient, setEditingClient] = React.useState<ClientRecord | null>(null);
  const [selectedClient, setSelectedClient] = React.useState<ClientRecord | null>(null);
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [whatsapp, setWhatsapp] = React.useState('');
  const [companyName, setCompanyName] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [clientError, setClientError] = React.useState('');

  const filtered = clients.filter((c) => {
    const q = search.toLowerCase();
    return (
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.companyName.toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      (c.whatsapp || '').toLowerCase().includes(q)
    );
  });

  function openNewClientModal() {
    setEditingClient(null);
    setName('');
    setEmail('');
    setPhone('');
    setWhatsapp('');
    setCompanyName('');
    setNotes('');
    setClientError('');
    setShowAdd(true);
  }

  function openEditClientModal(c: ClientRecord) {
    setEditingClient(c);
    setName(c.name);
    setEmail(c.email);
    setPhone(c.phone || '');
    setWhatsapp(c.whatsapp || '');
    setCompanyName(c.companyName || '');
    setNotes(c.notes || '');
    setClientError('');
    setShowAdd(true);
  }

  async function handleAddClient(e: React.FormEvent) {
    e.preventDefault();
    setClientError('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2) {
      setClientError('Client name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setClientError('Enter a valid email address.');
      return;
    }
    const payload = {
      name: trimmedName,
      email: trimmedEmail,
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      companyName: companyName.trim(),
      notes: notes.trim(),
    };
    const res = editingClient
      ? await apiFetch(`/api/admin/clients/${editingClient.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await apiFetch('/api/admin/clients', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    if (res.ok) {
      setShowAdd(false);
      setEditingClient(null);
      setName('');
      setEmail('');
      setPhone('');
      setWhatsapp('');
      setCompanyName('');
      setNotes('');
      await onReload();
    } else {
      const data = await res.json().catch(() => ({}));
      setClientError(data.error || 'Could not save client.');
    }
  }

  async function handleDeleteClient(id: number) {
    setClientError('');
    const res = await apiFetch(`/api/admin/clients/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await onReload();
    } else {
      const data = await res.json().catch(() => ({}));
      setClientError(data.error || 'Could not delete client.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A1A1AA]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients or companies..."
            className="w-72 rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl py-2 pl-9 pr-3 text-sm text-white focus:border-[#E84388] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openNewClientModal}
          className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Add Client</span>
        </button>
      </div>

      {clientError && !showAdd && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {clientError}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#A1A1AA]/20 text-xs text-[#A1A1AA]">
            <tr>
              <th className="px-4 py-3 font-medium">Client</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 text-right font-medium">Orders</th>
              <th className="px-4 py-3 text-right font-medium">Project Value</th>
              <th className="px-4 py-3 text-right font-medium">Received</th>
              <th className="px-4 py-3 text-right font-medium">Outstanding</th>
              <th className="px-4 py-3 text-right font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#A1A1AA]/12">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{c.name}</p>
                  <p className="text-xs text-[#A1A1AA]">{c.companyName || 'Individual Client'}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#A1A1AA]">
                  <p>{c.email}</p>
                  <p>{c.whatsapp || c.phone}</p>
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-white tabular-nums">
                  {c.orderCount || 0}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-white tabular-nums">
                  {formatMoney(c.totalProjectValue || 0, currency)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-emerald-400 tabular-nums">
                  {formatMoney(c.totalReceivedPayments || 0, currency)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-amber-400 tabular-nums">
                  {formatMoney(c.outstandingBalance || 0, currency)}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedClient(c)}
                      className="rounded-md border border-[#A1A1AA]/20 px-2.5 py-1 text-xs text-white hover:border-[#E84388]/55"
                    >
                      History
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${c.name}`}
                      onClick={() => openEditClientModal(c)}
                      className="rounded-md border border-[#A1A1AA]/20 p-1.5 text-[#A1A1AA] hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => handleDeleteClient(c.id)}
                      className="rounded-md border border-[#A1A1AA]/20 p-1.5 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#A1A1AA]">
                  No clients added yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {editingClient ? 'Edit Client Record' : 'Add Client Record'}
              </h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-[#A1A1AA]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddClient} className="mt-4 space-y-3">
              {clientError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {clientError}
                </div>
              )}
              <input type="text" required minLength={2} placeholder="Client Full Name *" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <input type="email" required placeholder="Email Address *" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <div className="grid grid-cols-2 gap-3">
                <input type="tel" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                <input type="tel" placeholder="WhatsApp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              </div>
              <input type="text" placeholder="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <textarea rows={2} placeholder="Client Notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]">Cancel</button>
                <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-sm font-medium text-white">Save Client</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedClient && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">{selectedClient.name}</h3>
                <p className="text-xs text-[#A1A1AA]">{selectedClient.companyName} · {selectedClient.email}</p>
              </div>
              <button type="button" onClick={() => setSelectedClient(null)} className="text-[#A1A1AA]"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-3 text-sm text-[#A1A1AA]">{selectedClient.notes || 'No internal notes logged.'}</p>
            <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-white">Order History</h4>
            <div className="mt-2 space-y-2">
              {orders.filter((o) => o.clientId === selectedClient.id).map((o) => (
                <div key={o.id} className="flex items-center justify-between rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-xs">
                  <div>
                    <p className="font-medium text-white">{o.projectName}</p>
                    <p className="text-[#A1A1AA]">{o.orderNumber} · {o.orderDate} · {o.status}</p>
                  </div>
                  <span className="font-mono text-white tabular-nums">{formatMoney(o.agreedAmount, currency)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. TEAM MANAGEMENT & TASKS BOARD
// ============================================================================
export function TeamManagementModule({
  user,
  teamMembers,
  tasks,
  apiFetch,
  onReload,
}: {
  user: AuthUser;
  teamMembers: TeamMember[];
  tasks: TaskRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [showMemberModal, setShowMemberModal] = React.useState(false);
  const [editing, setEditing] = React.useState<TeamMember | null>(null);
  const [name, setName] = React.useState('');
  const [designation, setDesignation] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [whatsapp, setWhatsapp] = React.useState('');
  const [department, setDepartment] = React.useState('');
  const [joiningDate, setJoiningDate] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [bio, setBio] = React.useState('');
  const [profileImage, setProfileImage] = React.useState('');
  const [skillsText, setSkillsText] = React.useState('');
  const [memberError, setMemberError] = React.useState('');

  const canEditTeam = user.role === 'Super Admin' || user.role === 'Admin / Manager';

  function openAdd() {
    setEditing(null);
    setName('');
    setDesignation('');
    setEmail('');
    setPhone('');
    setWhatsapp('');
    setDepartment('');
    setJoiningDate('');
    setNotes('');
    setBio('');
    setProfileImage('');
    setSkillsText('');
    setMemberError('');
    setShowMemberModal(true);
  }

  function openEdit(m: TeamMember) {
    setEditing(m);
    setName(m.name);
    setDesignation(m.designation);
    setEmail(m.email || '');
    setPhone(m.phone || '');
    setWhatsapp(m.whatsapp || '');
    setDepartment(m.department || '');
    setJoiningDate(m.joiningDate || '');
    setNotes(m.notes || '');
    setBio(m.bio);
    setProfileImage(m.profileImage || '');
    setSkillsText(m.skills.join(', '));
    setMemberError('');
    setShowMemberModal(true);
  }

  async function handleSaveMember(e: React.FormEvent) {
    e.preventDefault();
    setMemberError('');
    const trimmedName = name.trim();
    const trimmedDesignation = designation.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2) {
      setMemberError('Name must be at least 2 characters.');
      return;
    }
    if (trimmedDesignation.length < 2) {
      setMemberError('Designation must be at least 2 characters.');
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setMemberError('Enter a valid Gmail / email address or leave blank.');
      return;
    }
    const payload = {
      name: trimmedName,
      designation: trimmedDesignation,
      email: trimmedEmail,
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      department: department.trim(),
      joiningDate: joiningDate.trim(),
      notes: notes.trim(),
      bio: bio.trim(),
      profileImage: profileImage.trim(),
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const res = editing
      ? await apiFetch(`/api/admin/team/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      : await apiFetch('/api/admin/team', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    if (res.ok) {
      setShowMemberModal(false);
      setEditing(null);
      await onReload();
    } else {
      const data = await res.json().catch(() => ({}));
      setMemberError(data.error || 'Could not save team member.');
    }
  }

  async function handleDeleteMember(id: number) {
    setMemberError('');
    const res = await apiFetch(`/api/admin/team/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await onReload();
    } else {
      const data = await res.json().catch(() => ({}));
      setMemberError(data.error || 'Could not delete team member.');
    }
  }

  async function handleTaskStatus(taskId: number, status: TaskStatus) {
    const res = await apiFetch(`/api/admin/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) await onReload();
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Studio Employees & Team Members (Synced to Public Website)
          </h2>
          {canEditTeam && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-sm font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Add Employee / Member</span>
            </button>
          )}
        </div>

        {memberError && !showMemberModal && (
          <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {memberError}
          </div>
        )}

        {teamMembers.length === 0 ? (
          <div className="mt-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-8 text-center">
            <p className="text-sm text-[#A1A1AA]">
              No employees or team members added yet. Add your team members with their Gmail, phone number, and role to save in the database and assign orders or revenue shares.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {teamMembers.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-5">
                <div className="min-w-0">
                  <p className="font-display text-base font-semibold text-white">{m.name}</p>
                  <p className="text-xs text-[#F472B6]">
                    {m.designation} {m.department ? `· ${m.department}` : ''}
                  </p>
                  {(m.email || m.phone || m.whatsapp) && (
                    <div className="mt-2 space-y-0.5 text-xs text-white/90">
                      {m.email && <p>Gmail: {m.email}</p>}
                      {(m.phone || m.whatsapp) && (
                        <p className="font-mono tabular-nums">
                          {m.phone ? `Phone: ${m.phone}` : ''}
                          {m.phone && m.whatsapp ? ' · ' : ''}
                          {m.whatsapp ? `WhatsApp: ${m.whatsapp}` : ''}
                        </p>
                      )}
                    </div>
                  )}
                  {m.bio && (
                    <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">{m.bio}</p>
                  )}
                  {m.skills.length > 0 && (
                    <p className="mt-2 text-xs text-white/80">{m.skills.join(' · ')}</p>
                  )}
                  {(m.joiningDate || m.notes) && (
                    <p className="mt-1.5 text-[11px] text-[#A1A1AA]">
                      {m.joiningDate ? `Joined: ${m.joiningDate}` : ''}
                      {m.joiningDate && m.notes ? ' · ' : ''}
                      {m.notes || ''}
                    </p>
                  )}
                </div>
                {canEditTeam && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      className="rounded-lg border border-[#A1A1AA]/20 px-3 py-1.5 text-xs text-white hover:border-[#E84388]/55"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${m.name}`}
                      onClick={() => handleDeleteMember(m.id)}
                      className="rounded-lg border border-[#A1A1AA]/20 p-1.5 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="font-display text-lg font-semibold text-white">Assigned Project Tasks</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {TASK_STATUSES.map((colStatus) => (
            <div key={colStatus} className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/80 backdrop-blur-xl p-4">
              <div className="mb-3 flex items-center justify-between border-b border-[#A1A1AA]/14 pb-2">
                <span className="text-xs font-semibold text-white">{colStatus}</span>
                <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                  {tasks.filter((t) => t.status === colStatus).length}
                </span>
              </div>
              <div className="space-y-2.5">
                {tasks
                  .filter((t) => t.status === colStatus)
                  .map((t) => (
                    <div key={t.id} className="rounded-lg border border-[#A1A1AA]/14 bg-[#141414]/90 p-3">
                      <p className="text-xs font-medium text-white">{t.title}</p>
                      <p className="mt-1 text-[11px] text-[#A1A1AA]">
                        {t.orderNumber} · {t.assignedMemberName}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#F472B6]">{t.priority}</span>
                        <select
                          aria-label={`Change status for ${t.title}`}
                          value={t.status}
                          onChange={(e) => handleTaskStatus(t.id, e.target.value as TaskStatus)}
                          className="rounded border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl px-1.5 py-0.5 text-[11px] text-white"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {showMemberModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {editing ? 'Edit Team Member' : 'Add Employee / Team Member'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowMemberModal(false);
                  setEditing(null);
                }}
                className="text-[#A1A1AA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMember} className="mt-4 space-y-3">
              {memberError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {memberError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input type="text" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                <input type="text" required minLength={2} value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Role / Designation *" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Gmail / Email (Admin Only)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone Number (Admin Only)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="WhatsApp Number" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Department" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} aria-label="Joining Date" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              </div>
              <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Short Biography (optional)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <input type="text" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Skills (comma-separated, optional)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <input type="text" value={profileImage} onChange={(e) => setProfileImage(e.target.value)} placeholder="Profile Image URL (optional)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal Admin Notes (optional)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMemberModal(false);
                    setEditing(null);
                  }}
                  className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA]"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-sm font-medium text-white">
                  {editing ? 'Save Profile' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
