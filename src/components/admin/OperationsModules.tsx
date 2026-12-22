import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Edit3,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Linkedin,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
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
import {
  ADMIN_FAST_EASE,
  ADMIN_SPRING,
  AdminActionButton,
  AdminCountUp,
  AdminMoneyCountUp,
  AdminStaggerGrid,
  AdminStaggerItem,
} from './AdminMotionPrimitives';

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
      <AdminStaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <AdminStaggerItem>
          <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E84388]/45">
            <p className="text-xs text-[#A1A1AA]">Active / Total Orders</p>
            <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
              <AdminCountUp value={orderTotals.count} durationMs={480} />{' '}
              <span className="text-sm font-normal text-[#A1A1AA]">
                / <AdminCountUp value={orders.length} durationMs={520} />
              </span>
            </p>
          </div>
        </AdminStaggerItem>
        {canViewFinance && (
          <>
            <AdminStaggerItem>
              <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E84388]/45">
                <p className="text-xs text-[#A1A1AA]">Total Project Deal Value</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#F472B6] tabular-nums">
                  <AdminMoneyCountUp amount={orderTotals.totalAgreed} currency={currency} durationMs={560} />
                </p>
              </div>
            </AdminStaggerItem>
            <AdminStaggerItem>
              <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/45">
                <p className="text-xs text-[#A1A1AA]">Remaining Client Due</p>
                <p className="mt-1 font-mono text-xl font-bold text-amber-400 tabular-nums">
                  <AdminMoneyCountUp amount={orderTotals.totalDue} currency={currency} durationMs={580} />
                </p>
              </div>
            </AdminStaggerItem>
          </>
        )}
      </AdminStaggerGrid>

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
          <AdminActionButton
            variant="primary"
            loadingLabel="Opening..."
            onClick={openNewOrderModal}
            className="rounded-full px-5 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Create Order</span>
          </AdminActionButton>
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
                    <AdminActionButton
                      variant="neutral"
                      loadingLabel="Opening..."
                      onClick={() => setActiveOrderTasks(o)}
                      className="px-2.5 py-1.5 text-xs"
                    >
                      Tasks ({tasks.filter((t) => t.orderId === o.id).length})
                    </AdminActionButton>
                    {canManageOrders && (
                      <AdminActionButton
                        variant="edit"
                        ariaLabel={`Edit ${o.orderNumber}`}
                        loadingLabel="Wait..."
                        onClick={() => openEditOrderModal(o)}
                        className="px-2.5 py-1.5 text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </AdminActionButton>
                    )}
                    {canDeleteOrder && (
                      <AdminActionButton
                        variant="danger"
                        ariaLabel={`Delete ${o.orderNumber}`}
                        loadingLabel="Deleting..."
                        onClick={() => handleDeleteOrder(o.id)}
                        className="px-2.5 py-1.5 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </AdminActionButton>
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
        <AdminActionButton
          variant="primary"
          loadingLabel="Opening..."
          onClick={openNewClientModal}
          className="px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4" />
          <span>Add Client</span>
        </AdminActionButton>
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
                    <AdminActionButton
                      variant="neutral"
                      loadingLabel="Opening..."
                      onClick={() => setSelectedClient(c)}
                      className="px-2.5 py-1.5 text-xs"
                    >
                      History
                    </AdminActionButton>
                    <AdminActionButton
                      variant="edit"
                      ariaLabel={`Edit ${c.name}`}
                      loadingLabel="Wait..."
                      onClick={() => openEditClientModal(c)}
                      className="px-2.5 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </AdminActionButton>
                    <AdminActionButton
                      variant="danger"
                      ariaLabel={`Delete ${c.name}`}
                      loadingLabel="Deleting..."
                      onClick={() => handleDeleteClient(c.id)}
                      className="px-2.5 py-1.5 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </AdminActionButton>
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
function normalizeExternalUrlForSave(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

function getSafeDisplayUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return '';
}

async function compressEmployeePhotoToDataUrl(file: File): Promise<string> {
  const allowedTypes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
  ]);
  if (!allowedTypes.has(file.type.toLowerCase())) {
    throw new Error('Please choose a JPG, PNG, WebP, GIF, or AVIF image file.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 12 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not process the selected image.'));
    el.src = rawDataUrl;
  });

  const maxSide = 420;
  const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round((img.width || 1) * scale));
  const height = Math.max(1, Math.round((img.height || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let dataUrl = canvas.toDataURL('image/webp', 0.82);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  }
  if (dataUrl.length > 850_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.68);
  }
  if (dataUrl.length > 850_000) {
    throw new Error('Image is still too large after compression. Please try a smaller photo.');
  }
  return dataUrl;
}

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
  const [linkedinUrl, setLinkedinUrl] = React.useState('');
  const [portfolioUrl, setPortfolioUrl] = React.useState('');
  const [behanceUrl, setBehanceUrl] = React.useState('');
  const [githubUrl, setGithubUrl] = React.useState('');
  const [skillsText, setSkillsText] = React.useState('');
  const [photoProcessing, setPhotoProcessing] = React.useState(false);
  const [savingMember, setSavingMember] = React.useState(false);
  const [memberError, setMemberError] = React.useState('');
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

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
    setLinkedinUrl('');
    setPortfolioUrl('');
    setBehanceUrl('');
    setGithubUrl('');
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
    setLinkedinUrl(m.socialLinks?.linkedin || '');
    setPortfolioUrl(m.socialLinks?.website || '');
    setBehanceUrl(m.socialLinks?.behance || '');
    setGithubUrl(m.socialLinks?.github || '');
    setSkillsText(m.skills.join(', '));
    setMemberError('');
    setShowMemberModal(true);
  }

  async function handlePhotoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMemberError('');
    setPhotoProcessing(true);
    try {
      const compressed = await compressEmployeePhotoToDataUrl(file);
      setProfileImage(compressed);
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setPhotoProcessing(false);
    }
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
    const socialLinks: Record<string, string> = {};
    const cleanLinkedin = normalizeExternalUrlForSave(linkedinUrl);
    const cleanPortfolio = normalizeExternalUrlForSave(portfolioUrl);
    const cleanBehance = normalizeExternalUrlForSave(behanceUrl);
    const cleanGithub = normalizeExternalUrlForSave(githubUrl);
    if (cleanLinkedin) socialLinks.linkedin = cleanLinkedin;
    if (cleanPortfolio) socialLinks.website = cleanPortfolio;
    if (cleanBehance) socialLinks.behance = cleanBehance;
    if (cleanGithub) socialLinks.github = cleanGithub;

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
      socialLinks,
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    setSavingMember(true);
    try {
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
    } finally {
      setSavingMember(false);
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

  const completedTasksCount = tasks.filter((t) => t.status === 'Completed').length;
  const membersWithPhotoCount = teamMembers.filter((m) => Boolean(m.profileImage?.trim())).length;

  return (
    <div className="space-y-8">
      {/* Quick Team Summary Strip with Fast Count-Up */}
      <AdminStaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <AdminStaggerItem>
          <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E84388]/45">
            <p className="text-xs text-[#A1A1AA]">Total Team Members</p>
            <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
              <AdminCountUp value={teamMembers.length} durationMs={480} />
            </p>
          </div>
        </AdminStaggerItem>
        <AdminStaggerItem>
          <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F5A623]/45">
            <p className="text-xs text-[#A1A1AA]">Profiles With Photo</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#F5A623] tabular-nums">
              <AdminCountUp value={membersWithPhotoCount} durationMs={520} />{' '}
              <span className="text-sm font-normal text-[#A1A1AA]">
                / <AdminCountUp value={teamMembers.length} durationMs={520} />
              </span>
            </p>
          </div>
        </AdminStaggerItem>
        <AdminStaggerItem>
          <div className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-5 py-4 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400/45">
            <p className="text-xs text-[#A1A1AA]">Completed Tasks</p>
            <p className="mt-1 font-display text-2xl font-bold text-emerald-400 tabular-nums">
              <AdminCountUp value={completedTasksCount} durationMs={520} />{' '}
              <span className="text-sm font-normal text-[#A1A1AA]">
                / <AdminCountUp value={tasks.length} durationMs={540} />
              </span>
            </p>
          </div>
        </AdminStaggerItem>
      </AdminStaggerGrid>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Studio Employees & Team Members (Synced to Public Website)
          </h2>
          {canEditTeam && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={openAdd}
              className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] px-4 py-2 text-sm font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Add Employee / Member</span>
            </motion.button>
          )}
        </div>

        {memberError && !showMemberModal && (
          <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {memberError}
          </div>
        )}

        {teamMembers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: ADMIN_FAST_EASE }}
            className="mt-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 backdrop-blur-xl p-8 text-center"
          >
            <p className="text-sm text-[#A1A1AA]">
              No employees or team members added yet. Add your team members with their photo, LinkedIn, portfolio link, Gmail, and role to save permanently in the database.
            </p>
          </motion.div>
        ) : (
          <AdminStaggerGrid className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2" stagger={0.055}>
            {teamMembers.map((m) => {
              const linkedinHref = getSafeDisplayUrl(m.socialLinks?.linkedin);
              const portfolioHref = getSafeDisplayUrl(m.socialLinks?.website);
              const behanceHref = getSafeDisplayUrl(m.socialLinks?.behance);
              const githubHref = getSafeDisplayUrl(m.socialLinks?.github);
              const initials = m.name
                .split(/\s+/)
                .filter(Boolean)
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              return (
                <AdminStaggerItem key={m.id}>
                  <motion.div
                    whileHover={{ y: -3 }}
                    transition={ADMIN_SPRING}
                    className="flex h-full items-start justify-between gap-4 rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 p-5 backdrop-blur-xl transition-colors hover:border-[#E84388]/45"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      {m.profileImage ? (
                        <img
                          src={m.profileImage}
                          alt={m.name}
                          className="h-14 w-14 shrink-0 rounded-2xl border border-white/15 object-cover shadow-lg shadow-black/35"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E84388] via-[#F16A4C] to-[#F5A623] font-display text-base font-bold text-white shadow-lg shadow-[#E84388]/20">
                          {initials || 'RS'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-base font-semibold text-white">{m.name}</p>
                        <p className="text-xs text-[#F472B6]">
                          {m.designation} {m.department ? `· ${m.department}` : ''}
                        </p>
                        {(m.email || m.phone || m.whatsapp) && (
                          <div className="mt-2 space-y-0.5 text-xs text-white/90">
                            {m.email && <p className="truncate">Gmail: {m.email}</p>}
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
                        {(linkedinHref || portfolioHref || behanceHref || githubHref) && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {linkedinHref && (
                              <a
                                href={linkedinHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition-all hover:scale-105 hover:border-sky-300/60 hover:bg-sky-500/22"
                              >
                                <Linkedin className="h-3 w-3" />
                                <span>LinkedIn</span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                              </a>
                            )}
                            {portfolioHref && (
                              <a
                                href={portfolioHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E84388]/40 bg-[#E84388]/12 px-2.5 py-1 text-[11px] font-semibold text-[#F472B6] transition-all hover:scale-105 hover:border-[#E84388]/70 hover:bg-[#E84388]/22"
                              >
                                <Globe className="h-3 w-3" />
                                <span>Portfolio</span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                              </a>
                            )}
                            {behanceHref && (
                              <a
                                href={behanceHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#A1A1AA]/25 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/85 transition-all hover:scale-105 hover:border-[#F5A623]/55 hover:text-white"
                              >
                                <span>Behance</span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                              </a>
                            )}
                            {githubHref && (
                              <a
                                href={githubHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#A1A1AA]/25 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/85 transition-all hover:scale-105 hover:border-[#F5A623]/55 hover:text-white"
                              >
                                <span>GitHub</span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                              </a>
                            )}
                          </div>
                        )}
                        {(m.joiningDate || m.notes) && (
                          <p className="mt-2 text-[11px] text-[#A1A1AA]">
                            {m.joiningDate ? `Joined: ${m.joiningDate}` : ''}
                            {m.joiningDate && m.notes ? ' · ' : ''}
                            {m.notes || ''}
                          </p>
                        )}
                      </div>
                    </div>
                    {canEditTeam && (
                      <div className="flex shrink-0 items-center gap-2">
                        <AdminActionButton
                          variant="edit"
                          loadingLabel="Wait..."
                          onClick={() => openEdit(m)}
                          className="px-3 py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </AdminActionButton>
                        <AdminActionButton
                          variant="danger"
                          ariaLabel={`Delete ${m.name}`}
                          loadingLabel="Deleting..."
                          onClick={() => handleDeleteMember(m.id)}
                          className="px-2.5 py-1.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </AdminActionButton>
                      </div>
                    )}
                  </motion.div>
                </AdminStaggerItem>
              );
            })}
          </AdminStaggerGrid>
        )}
      </div>

      <div>
        <h2 className="font-display text-lg font-semibold text-white">Assigned Project Tasks</h2>
        <AdminStaggerGrid className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4" stagger={0.05}>
          {TASK_STATUSES.map((colStatus) => {
            const colTasks = tasks.filter((t) => t.status === colStatus);
            return (
              <AdminStaggerItem key={colStatus}>
                <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/80 p-4 backdrop-blur-xl">
                  <div className="mb-3 flex items-center justify-between border-b border-[#A1A1AA]/14 pb-2">
                    <span className="text-xs font-semibold text-white">{colStatus}</span>
                    <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-semibold text-[#F472B6] tabular-nums">
                      <AdminCountUp value={colTasks.length} durationMs={460} />
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {colTasks.map((t) => (
                      <motion.div
                        key={t.id}
                        layout
                        whileHover={{ y: -2, scale: 1.01 }}
                        transition={ADMIN_SPRING}
                        className="rounded-lg border border-[#A1A1AA]/14 bg-[#141414]/90 p-3"
                      >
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
                      </motion.div>
                    ))}
                  </div>
                </div>
              </AdminStaggerItem>
            );
          })}
        </AdminStaggerGrid>
      </div>

      <AnimatePresence>
        {showMemberModal && (
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={ADMIN_SPRING}
              className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/95 p-6 shadow-2xl backdrop-blur-2xl"
            >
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
                  className="rounded-lg p-1 text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveMember} className="mt-4 space-y-4">
                {memberError && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    {memberError}
                  </div>
                )}

                {/* Employee Photo Upload (Saved directly in Database) */}
                <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#141414]/75 p-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#E84388]/25 via-[#1B1B1D] to-[#F5A623]/25">
                      {photoProcessing ? (
                        <Spinner size="sm" />
                      ) : profileImage ? (
                        <img
                          src={profileImage}
                          alt="Employee preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-[#A1A1AA]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white">
                        Employee Photo (Stored in Database)
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                        Upload JPG, PNG, WebP, or GIF. Automatically optimized and saved permanently.
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                          onChange={handlePhotoFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={photoProcessing}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E84388]/45 bg-[#E84388]/15 px-3 py-1.5 text-xs font-semibold text-[#F472B6] transition-colors hover:bg-[#E84388]/25 disabled:opacity-50"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>{photoProcessing ? 'Processing...' : profileImage ? 'Change Photo' : 'Upload Photo'}</span>
                        </button>
                        {profileImage && (
                          <AdminActionButton
                            variant="danger"
                            loadingLabel="Removing..."
                            onClick={() => setProfileImage('')}
                            className="px-2.5 py-1.5 text-xs"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Remove Photo</span>
                          </AdminActionButton>
                        )}
                      </div>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={profileImage.startsWith('data:image/') ? '' : profileImage}
                    onChange={(e) => setProfileImage(e.target.value)}
                    placeholder={
                      profileImage.startsWith('data:image/')
                        ? 'Uploaded photo ready to save (or paste an image URL to replace)'
                        : 'Or paste an external image URL (optional)'
                    }
                    className="mt-3 w-full rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 px-3 py-1.5 text-xs text-white placeholder:text-[#71717A]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input type="text" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                  <input type="text" required minLength={2} value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Role / Designation *" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                </div>

                {/* Clickable Portfolio & LinkedIn Links */}
                <div className="rounded-xl border border-[#A1A1AA]/20 bg-[#141414]/65 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-white">
                    LinkedIn & Portfolio Links (Clickable on Admin & Public Website)
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="relative">
                      <Linkedin className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-sky-400" />
                      <input
                        type="text"
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="LinkedIn URL (e.g. linkedin.com/in/...)"
                        className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/90 py-2 pl-8 pr-3 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div className="relative">
                      <Globe className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#F472B6]" />
                      <input
                        type="text"
                        value={portfolioUrl}
                        onChange={(e) => setPortfolioUrl(e.target.value)}
                        placeholder="Portfolio / Website URL"
                        className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/90 py-2 pl-8 pr-3 text-xs text-white focus:border-[#E84388] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={behanceUrl}
                      onChange={(e) => setBehanceUrl(e.target.value)}
                      placeholder="Behance URL (optional)"
                      className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/90 px-3 py-1.5 text-xs text-white focus:border-[#F5A623] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="GitHub URL (optional)"
                      className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#1B1B1D]/90 px-3 py-1.5 text-xs text-white focus:border-[#F5A623] focus:outline-none"
                    />
                  </div>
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
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal Admin Notes (optional)" className="w-full rounded-lg border border-[#A1A1AA]/20 bg-[#141414]/90 px-3 py-2 text-sm text-white" />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMemberModal(false);
                      setEditing(null);
                    }}
                    className="rounded-lg border border-[#A1A1AA]/20 px-4 py-2 text-sm text-[#A1A1AA] hover:text-white"
                  >
                    Cancel
                  </button>
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    disabled={savingMember || photoProcessing}
                    className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient px-4 py-2 text-sm font-medium text-white shadow-[0_8px_24px_-6px_rgba(245,166,35,0.40)] disabled:opacity-60"
                  >
                    {savingMember && <Spinner size="xs" />}
                    <span>{editing ? 'Save Profile' : 'Add Member'}</span>
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
