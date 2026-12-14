import React from 'react';
import { AlertTriangle, CheckCircle2, Plus, Receipt, Sparkles, Trash2, Wallet, X, Zap } from 'lucide-react';
import type {
  AuthUser,
  DistributionShare,
  ExpenseCategory,
  ExpenseRecord,
  IncomeTransaction,
  OrderRecord,
  PaymentMethod,
  PaymentStatus,
  ProjectDistributionConfig,
  TeamEarningRecord,
  TeamMember,
  TeamPayoutRecord,
} from '../../types/studio';
import {
  calculateCompanyFinancials,
  calculateProjectDistribution,
  validateDistributionPercentages,
} from '../../lib/finance';
import { formatMoney } from './OverviewModule';
import { Spinner } from '../common/LoadingSpinner';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Marketing Expenses',
  'Advertising Expenses',
  'Software & Subscriptions',
  'Domain & Hosting',
  'Equipment',
  'Internet & Utilities',
  'Office Expenses',
  'Project-related Expenses',
  'Transportation',
  'Other Expenses',
];

const PAYMENT_METHODS: PaymentMethod[] = ['Bank Transfer', 'Cash', 'Online Payment', 'Other'];

function splitPercentagesEqually(shares: DistributionShare[]): DistributionShare[] {
  if (shares.length === 0) return shares;
  const base = Math.floor((100 / shares.length) * 100) / 100;
  const remainder = Number((100 - base * shares.length).toFixed(2));
  return shares.map((item, idx) => ({
    ...item,
    percentage: idx === 0 ? Number((base + remainder).toFixed(2)) : base,
  }));
}

// ============================================================================
// 4. INCOME MANAGEMENT
// ============================================================================
export function IncomeModule({
  currency,
  orders,
  incomeTransactions,
  apiFetch,
  onReload,
}: {
  currency: string;
  orders: OrderRecord[];
  incomeTransactions: IncomeTransaction[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [showAdd, setShowAdd] = React.useState(false);
  const [orderId, setOrderId] = React.useState<number>(orders[0]?.id || 0);
  const [amount, setAmount] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('Bank Transfer');
  const [transactionDate, setTransactionDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>('Paid');
  const [notes, setNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [quickSuccess, setQuickSuccess] = React.useState('');

  const totalPaid = incomeTransactions
    .filter((tx) => tx.paymentStatus === 'Paid')
    .reduce((s, tx) => s + tx.amount, 0);
  const pendingTxList = incomeTransactions.filter((tx) => tx.paymentStatus === 'Pending');
  const totalPending = pendingTxList.reduce((s, tx) => s + tx.amount, 0);

  React.useEffect(() => {
    if (orders.length > 0 && !orders.some((o) => o.id === orderId)) {
      setOrderId(orders[0].id);
    }
  }, [orders, orderId]);

  const selectedOrder = orders.find((o) => o.id === orderId) || orders[0];
  const selectedOrderDue = selectedOrder
    ? Math.max(
        0,
        selectedOrder.remainingBalance ??
          selectedOrder.agreedAmount - (selectedOrder.amountReceived || 0)
      )
    : 0;

  async function submitIncomePayload() {
    setError('');
    setQuickSuccess('');
    const resolvedOrderId = Number(orderId || orders[0]?.id || 0);
    const numericAmount = Number(amount);
    if (!Number.isInteger(resolvedOrderId) || resolvedOrderId <= 0) {
      setError('আগে একটি Order সিলেক্ট করুন (Create an order first)।');
      return false;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Payment amount 0 এর বেশি হতে হবে।');
      return false;
    }
    if (!transactionDate || transactionDate.trim().length < 4) {
      setError('সঠিক তারিখ দিন।');
      return false;
    }

    setSaving(true);
    try {
      const res = await apiFetch('/api/admin/income', {
        method: 'POST',
        body: JSON.stringify({
          orderId: resolvedOrderId,
          amount: numericAmount,
          paymentMethod,
          transactionDate,
          paymentStatus,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not record payment.');
        return false;
      }
      setShowAdd(false);
      setAmount('');
      setNotes('');
      setQuickSuccess('পেমেন্ট সফলভাবে যোগ হয়েছে।');
      await onReload();
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function handleAddIncome(e: React.FormEvent) {
    e.preventDefault();
    await submitIncomePayload();
  }

  async function handleStatusToggle(tx: IncomeTransaction, nextStatus: PaymentStatus) {
    const res = await apiFetch(`/api/admin/income/${tx.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ paymentStatus: nextStatus }),
    });
    if (res.ok) await onReload();
  }

  async function handleDelete(id: number) {
    const res = await apiFetch(`/api/admin/income/${id}`, { method: 'DELETE' });
    if (res.ok) await onReload();
  }

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-400/20 bg-[#181715]/85 backdrop-blur-xl px-5 py-4">
          <span className="text-xs text-[#A6A290]">Received Income (Paid)</span>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {formatMoney(totalPaid, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-400/20 bg-[#181715]/85 backdrop-blur-xl px-5 py-4">
          <span className="text-xs text-[#A6A290]">
            Pending Invoices ({pendingTxList.length})
          </span>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {formatMoney(totalPending, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl px-5 py-4">
          <span className="text-xs text-[#A6A290]">Total Income Entries</span>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#7DB3A6] tabular-nums">
            {incomeTransactions.length}
          </p>
        </div>
      </div>

      {/* Quick Add Income Card */}
      <div className="rounded-2xl border border-[#5C9688]/35 bg-gradient-to-br from-[#181715]/95 via-[#1C1E1B]/90 to-[#14201D]/85 p-5 backdrop-blur-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5C9688]/20 text-[#7DB3A6]">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                Quick Add Income (সহজে পেমেন্ট যোগ করুন)
              </h3>
              <p className="text-xs text-[#A6A290]">
                অর্ডার সিলেক্ট করে টাকা লিখুন — অথবা “Fill Due” চাপে বাকি টাকা অটো বসিয়ে দিন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setOrderId(orders[0]?.id || 0);
              setShowAdd(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#A6A290]/25 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:border-[#5C9688]/50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Detailed + Notes</span>
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            এখনো কোনো Order নেই। Income যোগ করার আগে <span className="font-semibold text-white">Orders</span> ট্যাবে গিয়ে একটি অর্ডার তৈরি করুন।
          </div>
        ) : (
          <form onSubmit={handleAddIncome} className="space-y-3">
            {error && !showAdd && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}
            {quickSuccess && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {quickSuccess}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1 block text-[11px] text-[#A6A290]">Select Order *</label>
                <select
                  required
                  aria-label="Quick select order"
                  value={orderId}
                  onChange={(e) => setOrderId(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-xs text-white"
                >
                  {orders.map((o) => {
                    const due = Math.max(
                      0,
                      o.remainingBalance ?? o.agreedAmount - (o.amountReceived || 0)
                    );
                    return (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {o.projectName} (Due: {formatMoney(due, currency)})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="md:col-span-3">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] text-[#A6A290]">Amount ({currency}) *</label>
                  {selectedOrderDue > 0 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(selectedOrderDue))}
                      className="rounded bg-[#5C9688]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#7DB3A6] hover:bg-[#5C9688]/30"
                    >
                      Fill Due ({formatMoney(selectedOrderDue, currency)})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  placeholder={`e.g. ${selectedOrderDue || 5000}`}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 font-mono text-xs text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] text-[#A6A290]">Method</label>
                <select
                  aria-label="Quick payment method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-2.5 py-2 text-xs text-white"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="mb-1 block text-[11px] text-[#A6A290]">Date</label>
                  <input
                    type="date"
                    required
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rsa-cta-gradient px-4 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {saving ? (
                    <Spinner size="xs" label="Saving..." />
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Income</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#A6A290]/20 text-xs text-[#A6A290]">
            <tr>
              <th className="px-4 py-3 font-medium">Transaction ID</th>
              <th className="px-4 py-3 font-medium">Order & Client</th>
              <th className="px-4 py-3 font-medium">Method</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 text-right font-medium">Amount</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#A6A290]/12">
            {incomeTransactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-3 font-mono text-xs text-[#7DB3A6] tabular-nums">
                  {tx.transactionCode}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{tx.orderNumber}</p>
                  <p className="text-xs text-[#A6A290]">{tx.clientName}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#A6A290]">{tx.paymentMethod}</td>
                <td className="px-4 py-3 font-mono text-xs text-[#A6A290] tabular-nums">
                  {tx.transactionDate}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs font-medium text-white tabular-nums">
                  {formatMoney(tx.amount, currency)}
                </td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Payment status for ${tx.transactionCode}`}
                    value={tx.paymentStatus}
                    onChange={(e) => handleStatusToggle(tx, e.target.value as PaymentStatus)}
                    className={`rounded-md border border-[#A6A290]/20 bg-[#111111]/90 px-2 py-1 text-xs ${
                      tx.paymentStatus === 'Paid' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending (Unpaid)</option>
                    <option value="Failed">Failed</option>
                    <option value="Refunded">Refunded</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    aria-label={`Delete transaction ${tx.transactionCode}`}
                    onClick={() => handleDelete(tx.id)}
                    className="rounded-md border border-[#A6A290]/20 p-1.5 text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {incomeTransactions.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#A6A290]">
                  এখনো কোনো পেমেন্ট যোগ করা হয়নি। উপরের Quick Add Income ফর্ম দিয়ে সহজেই পেমেন্ট যোগ করুন।
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#A6A290]/20 bg-[#181715]/95 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A6A290]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                Record Client Payment (Detailed)
              </h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-[#A6A290]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddIncome} className="mt-4 space-y-3">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {error}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs text-[#A6A290]">Order *</label>
                <select
                  required
                  value={orders.length > 0 ? orderId : ''}
                  onChange={(e) => setOrderId(Number(e.target.value))}
                  disabled={orders.length === 0}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white disabled:opacity-60"
                >
                  {orders.length === 0 ? (
                    <option value="">No orders yet — create an order first</option>
                  ) : (
                    orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {o.projectName} ({o.clientName})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs text-[#A6A290]">Amount ({currency}) *</label>
                    {selectedOrderDue > 0 && (
                      <button
                        type="button"
                        onClick={() => setAmount(String(selectedOrderDue))}
                        className="text-[11px] text-[#7DB3A6] hover:underline"
                      >
                        Fill Due
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 font-mono text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#A6A290]">Date *</label>
                  <input
                    type="date"
                    required
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#A6A290]">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#A6A290]">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                  >
                    <option value="Paid">Paid (Counted as Received)</option>
                    <option value="Pending">Pending (Unpaid Invoice)</option>
                  </select>
                </div>
              </div>
              <input
                type="text"
                placeholder="Notes (milestone, reference)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg border border-[#A6A290]/20 px-4 py-2 text-sm text-[#A6A290]">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={orders.length === 0 || saving}
                  className="rsa-cta-gradient inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving ? <Spinner size="xs" label="Saving..." /> : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const QUICK_EXPENSE_PRESETS: Array<{
  label: string;
  title: string;
  category: ExpenseCategory;
}> = [
  { label: 'Meta Ads', title: 'Meta / Social Ads Boost', category: 'Advertising Expenses' },
  { label: 'Domain & Hosting', title: 'Domain & Hosting Renewal', category: 'Domain & Hosting' },
  { label: 'Software', title: 'Software / SaaS Subscription', category: 'Software & Subscriptions' },
  { label: 'Office', title: 'Office Utilities & Supplies', category: 'Office Expenses' },
  { label: 'Transport', title: 'Client Meeting / Transport', category: 'Transportation' },
];

// ============================================================================
// 5. EXPENSE MANAGEMENT
// ============================================================================
export function ExpenseModule({
  currency,
  orders,
  expenses,
  apiFetch,
  onReload,
}: {
  currency: string;
  orders: OrderRecord[];
  expenses: ExpenseRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [categoryFilter, setCategoryFilter] = React.useState('All');
  const [search, setSearch] = React.useState('');
  const [showAdd, setShowAdd] = React.useState(false);

  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<ExpenseCategory>('Project-related Expenses');
  const [amount, setAmount] = React.useState('');
  const [expenseDate, setExpenseDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('Online Payment');
  const [orderId, setOrderId] = React.useState<string>('');
  const [description, setDescription] = React.useState('');
  const [receiptName, setReceiptName] = React.useState('');
  const [receiptDataUrl, setReceiptDataUrl] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [quickSuccess, setQuickSuccess] = React.useState('');

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const marketingExpenses = expenses
    .filter((e) => e.category === 'Marketing Expenses' || e.category === 'Advertising Expenses')
    .reduce((s, e) => s + e.amount, 0);
  const studioProjectExpenses = Math.max(0, totalExpenses - marketingExpenses);

  const filtered = expenses.filter((e) => {
    const matchCat = categoryFilter === 'All' || e.category === categoryFilter;
    const q = search.toLowerCase();
    const matchQ =
      !q ||
      e.title.toLowerCase().includes(q) ||
      e.expenseCode.toLowerCase().includes(q) ||
      (e.orderNumber || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptDataUrl(reader.result.slice(0, 1_400_000));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setQuickSuccess('');
    const trimmedTitle = title.trim();
    const numericAmount = Number(amount);
    if (trimmedTitle.length < 2) {
      setError('খরচের নাম কমপক্ষে ২ অক্ষরের হতে হবে।');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      setError('সঠিক খরচের পরিমাণ দিন।');
      return;
    }
    if (!expenseDate || expenseDate.trim().length < 4) {
      setError('সঠিক তারিখ দিন।');
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch('/api/admin/expenses', {
        method: 'POST',
        body: JSON.stringify({
          title: trimmedTitle,
          category,
          amount: numericAmount,
          expenseDate,
          paymentMethod,
          orderId: orderId ? Number(orderId) : null,
          description: description.trim(),
          receiptName,
          receiptDataUrl,
        }),
      });
      if (res.ok) {
        setShowAdd(false);
        setTitle('');
        setAmount('');
        setDescription('');
        setReceiptName('');
        setReceiptDataUrl('');
        setQuickSuccess('খরচ সফলভাবে সেভ হয়েছে।');
        await onReload();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Could not record expense.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    const res = await apiFetch(`/api/admin/expenses/${id}`, { method: 'DELETE' });
    if (res.ok) await onReload();
  }

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-400/20 bg-[#181715]/85 backdrop-blur-xl px-5 py-4">
          <span className="text-xs text-[#A6A290]">Total Expenses ({expenses.length})</span>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {formatMoney(totalExpenses, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#D6522C]/25 bg-[#181715]/85 backdrop-blur-xl px-5 py-4">
          <span className="text-xs text-[#A6A290]">Marketing & Ads</span>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#E8704D] tabular-nums">
            {formatMoney(marketingExpenses, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl px-5 py-4">
          <span className="text-xs text-[#A6A290]">Studio & Project Costs</span>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#7DB3A6] tabular-nums">
            {formatMoney(studioProjectExpenses, currency)}
          </p>
        </div>
      </div>

      {/* Quick Add Expense Card */}
      <div className="rounded-2xl border border-[#D6522C]/35 bg-gradient-to-br from-[#181715]/95 via-[#1E1916]/90 to-[#241612]/85 p-5 backdrop-blur-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D6522C]/20 text-[#E8704D]">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                Quick Add Expense (১ ক্লিকে খরচ যোগ করুন)
              </h3>
              <p className="text-xs text-[#A6A290]">
                নিচের বাটনে ক্লিক করলে টাইটেল ও ক্যাটাগরি অটো বসে যাবে — শুধু টাকা লিখে সেভ করুন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#A6A290]/25 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:border-[#D6522C]/50"
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>Detailed + Receipt</span>
          </button>
        </div>

        {/* 1-Click Presets */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-[#A6A290]">Quick Presets:</span>
          {QUICK_EXPENSE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setTitle(preset.title);
                setCategory(preset.category);
                setQuickSuccess('');
              }}
              className="rounded-lg border border-[#A6A290]/20 bg-[#111111]/85 px-2.5 py-1 text-[11px] text-[#F2EFE9] transition hover:border-[#5C9688]/55 hover:text-[#7DB3A6]"
            >
              + {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleAddExpense} className="space-y-3">
          {error && !showAdd && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
          {quickSuccess && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {quickSuccess}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] text-[#A6A290]">What was spent? *</label>
              <input
                type="text"
                required
                minLength={2}
                placeholder="e.g. Facebook Ad Boost"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-[#A6A290]">Category</label>
              <select
                aria-label="Quick expense category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-2.5 py-2 text-xs text-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-[#A6A290]">Amount ({currency}) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-[#A6A290]">For Order / Office</label>
              <select
                aria-label="Quick expense linked order"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-2.5 py-2 text-xs text-white"
              >
                <option value="">Studio Overhead</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.projectName}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex items-end gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[11px] text-[#A6A290]">Date</label>
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-2.5 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rsa-cta-gradient px-4 text-xs font-semibold text-white disabled:opacity-50"
              >
                {saving ? (
                  <Spinner size="xs" label="Saving..." />
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Expense</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search expense, code, order..."
            className="w-60 rounded-lg border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl px-3 py-2 text-sm text-white"
          />
          <select
            aria-label="Filter expenses by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl px-3 py-2 text-sm text-white"
          >
            <option value="All">All 10 Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#A6A290]/20 text-xs text-[#A6A290]">
            <tr>
              <th className="px-4 py-3 font-medium">Expense ID</th>
              <th className="px-4 py-3 font-medium">Title & Description</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Linked Order</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 text-right font-medium">Amount</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#A6A290]/12">
            {filtered.map((exp) => (
              <tr key={exp.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-3 font-mono text-xs text-[#7DB3A6] tabular-nums">
                  {exp.expenseCode}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{exp.title}</p>
                  <p className="text-xs text-[#A6A290]">
                    {exp.description || exp.paymentMethod}
                    {exp.receiptName ? ` · Receipt: ${exp.receiptName}` : ''}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs text-[#A6A290]">{exp.category}</td>
                <td className="px-4 py-3 font-mono text-xs text-white/80">
                  {exp.orderNumber || 'Studio Overhead'}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-[#A6A290] tabular-nums">
                  {exp.expenseDate}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs font-medium text-amber-400 tabular-nums">
                  {formatMoney(exp.amount, currency)}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    aria-label={`Delete expense ${exp.expenseCode}`}
                    onClick={() => handleDelete(exp.id)}
                    className="rounded-md border border-[#A6A290]/20 p-1.5 text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#A6A290]">
                  {expenses.length === 0
                    ? 'এখনো কোনো খরচ যোগ করা হয়নি। উপরের Quick Add Expense থেকে সহজেই খরচ যোগ করুন।'
                    : 'No expenses match your search or category filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#A6A290]/20 bg-[#181715]/95 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A6A290]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">Record Business Expense (Detailed)</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-[#A6A290]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddExpense} className="mt-4 space-y-3">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {error}
                </div>
              )}
              <input
                type="text"
                required
                minLength={2}
                placeholder="Expense Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  placeholder={`Amount (${currency}) *`}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                />
                <select
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                >
                  <option value="">Studio Overhead (No Order)</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.projectName}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
              />
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs text-[#A6A290]">
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Receipt Attachment (Optional)</span>
                </label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleReceiptUpload}
                  className="w-full text-xs text-[#A6A290]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg border border-[#A6A290]/20 px-4 py-2 text-sm text-[#A6A290]">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rsa-cta-gradient inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving ? <Spinner size="xs" label="Saving..." /> : 'Save Expense'}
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
// 6. FINANCIAL OVERVIEW
// ============================================================================
export function FinancialOverviewModule({
  currency,
  orders,
  incomeTransactions,
  expenses,
}: {
  currency: string;
  orders: OrderRecord[];
  incomeTransactions: IncomeTransaction[];
  expenses: ExpenseRecord[];
}) {
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');

  const filteredIncome = incomeTransactions.filter((i) => {
    if (fromDate && i.transactionDate < fromDate) return false;
    if (toDate && i.transactionDate > toDate) return false;
    return true;
  });

  const filteredExpenses = expenses.filter((e) => {
    if (fromDate && e.expenseDate < fromDate) return false;
    if (toDate && e.expenseDate > toDate) return false;
    return true;
  });

  const summary = calculateCompanyFinancials(orders, filteredIncome, filteredExpenses);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Financial Ledger Summary
          </h2>
          <p className="text-xs text-[#A6A290]">
            Net Business Profit = Total Received Revenue − Total Business Expenses (Unpaid invoices excluded)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-1.5 text-xs text-white"
          />
          <span className="text-xs text-[#A6A290]">to</span>
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-1.5 text-xs text-white"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="rounded-lg border border-[#A6A290]/20 px-2.5 py-1.5 text-xs text-[#A6A290] hover:text-white"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-5">
          <p className="text-xs text-[#A6A290]">Total Agreed Project Value</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(summary.totalProjectValue, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-5">
          <p className="text-xs text-[#A6A290]">Total Received Revenue</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#7DB3A6] tabular-nums">
            {formatMoney(summary.totalReceivedRevenue, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-5">
          <p className="text-xs text-[#A6A290]">Outstanding Client Payments</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {formatMoney(summary.outstandingPayments, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-5">
          <p className="text-xs text-[#A6A290]">Total Business Expenses</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(summary.totalBusinessExpenses, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-5">
          <p className="text-xs text-[#A6A290]">Total Marketing & Ad Expenses</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(summary.totalMarketingExpenses, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-5">
          <p className="text-xs text-[#A6A290]">Net Business Profit</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              summary.netBusinessProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatMoney(summary.netBusinessProfit, currency)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl">
        <div className="border-b border-[#A6A290]/20 px-5 py-3">
          <h3 className="font-display text-sm font-semibold text-white">Project-Wise Profit Ledger</h3>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#A6A290]/20 text-xs text-[#A6A290]">
            <tr>
              <th className="px-4 py-3 font-medium">Order #</th>
              <th className="px-4 py-3 font-medium">Project</th>
              <th className="px-4 py-3 text-right font-medium">Agreed</th>
              <th className="px-4 py-3 text-right font-medium">Received</th>
              <th className="px-4 py-3 text-right font-medium">Expenses</th>
              <th className="px-4 py-3 text-right font-medium">Project Net Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#A6A290]/12">
            {orders.map((o) => {
              const recv = o.amountReceived || 0;
              const exp = o.applicableExpenses || 0;
              const net = recv - exp;
              return (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono text-xs text-[#7DB3A6]">{o.orderNumber}</td>
                  <td className="px-4 py-3 text-white">{o.projectName}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-[#A6A290] tabular-nums">
                    {formatMoney(o.agreedAmount, currency)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white tabular-nums">
                    {formatMoney(recv, currency)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-amber-400 tabular-nums">
                    {formatMoney(exp, currency)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                      net >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {formatMoney(net, currency)}
                  </td>
                </tr>
              );
            })}
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#A6A290]">
                  No project orders recorded yet.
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
// 7. PART 4: ADVANCED 4-MEMBER NET PROFIT REVENUE DISTRIBUTION SYSTEM
// ============================================================================
export function RevenueDistributionModule({
  user,
  currency,
  teamMembers,
  orders,
  defaultDistribution,
  projectDistributions,
  teamEarnings,
  teamPayouts,
  apiFetch,
  onReload,
}: {
  user: AuthUser;
  currency: string;
  teamMembers: TeamMember[];
  orders: OrderRecord[];
  defaultDistribution: DistributionShare[];
  projectDistributions: ProjectDistributionConfig[];
  teamEarnings: TeamEarningRecord[];
  teamPayouts: TeamPayoutRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canManageFinance = user.role === 'Super Admin' || user.role === 'Finance Manager';

  const [defaultDraft, setDefaultDraft] = React.useState<DistributionShare[]>(defaultDistribution);
  const [defaultMsg, setDefaultMsg] = React.useState('');
  const [defaultErr, setDefaultErr] = React.useState('');
  const [defaultSaving, setDefaultSaving] = React.useState(false);

  const [selectedOrderId, setSelectedOrderId] = React.useState<number>(orders[0]?.id || 0);
  const [orderMode, setOrderMode] = React.useState<'default' | 'custom'>('default');
  const [orderDraft, setOrderDraft] = React.useState<DistributionShare[]>(defaultDistribution);
  const [orderMsg, setOrderMsg] = React.useState('');
  const [orderErr, setOrderErr] = React.useState('');
  const [orderSaving, setOrderSaving] = React.useState(false);

  // Payout modal
  const [showPayoutModal, setShowPayoutModal] = React.useState(false);
  const [payoutMemberId, setPayoutMemberId] = React.useState<number>(teamMembers[0]?.id || 1);
  const [payoutOrderId, setPayoutOrderId] = React.useState<string>('');
  const [payoutAmount, setPayoutAmount] = React.useState('');
  const [payoutMethod, setPayoutMethod] = React.useState<PaymentMethod>('Bank Transfer');
  const [payoutDate, setPayoutDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [payoutNotes, setPayoutNotes] = React.useState('');
  const [payoutErr, setPayoutErr] = React.useState('');
  const [payoutSaving, setPayoutSaving] = React.useState(false);

  React.useEffect(() => {
    setDefaultDraft(defaultDistribution);
  }, [defaultDistribution]);

  React.useEffect(() => {
    if (orders.length > 0 && !orders.some((o) => o.id === selectedOrderId)) {
      setSelectedOrderId(orders[0].id);
    } else if (orders.length === 0 && selectedOrderId !== 0) {
      setSelectedOrderId(0);
    }
  }, [orders, selectedOrderId]);

  React.useEffect(() => {
    if (teamMembers.length > 0 && !teamMembers.some((m) => m.id === payoutMemberId)) {
      setPayoutMemberId(teamMembers[0].id);
    }
  }, [teamMembers, payoutMemberId]);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || orders[0];
  const selectedRule = projectDistributions.find((r) => r.orderId === selectedOrder?.id);

  React.useEffect(() => {
    if (!selectedOrder) {
      setOrderMode('default');
      setOrderDraft(defaultDistribution);
      return;
    }
    if (selectedRule) {
      setOrderMode(selectedRule.mode);
      setOrderDraft(
        selectedRule.shares.map((s) => ({
          ...s,
          memberName: teamMembers.find((m) => m.id === s.memberId)?.name || s.memberName,
        }))
      );
    } else {
      setOrderMode('default');
      setOrderDraft(defaultDistribution);
    }
  }, [selectedOrder?.id, selectedRule, defaultDistribution, teamMembers]);

  const defaultValidation = validateDistributionPercentages(defaultDraft);
  const orderValidation = validateDistributionPercentages(
    orderMode === 'default' ? defaultDraft : orderDraft
  );

  const livePreview = React.useMemo(() => {
    if (!selectedOrder || !orderValidation.valid) return null;
    const shares = orderMode === 'default' ? defaultDistribution : orderDraft;
    try {
      return calculateProjectDistribution({
        orderId: selectedOrder.id,
        agreedAmount: selectedOrder.agreedAmount,
        receivedRevenue: selectedOrder.amountReceived || 0,
        applicableExpenses: selectedOrder.applicableExpenses || 0,
        shares: shares.map((s) => ({
          ...s,
          memberName: teamMembers.find((m) => m.id === s.memberId)?.name || s.memberName,
        })),
      });
    } catch {
      return null;
    }
  }, [selectedOrder, orderMode, defaultDistribution, orderDraft, orderValidation.valid, teamMembers]);

  async function saveDefaultRules(e: React.FormEvent) {
    e.preventDefault();
    setDefaultErr('');
    setDefaultMsg('');
    if (!defaultValidation.valid) {
      setDefaultErr(defaultValidation.error || 'Invalid percentages.');
      return;
    }
    setDefaultSaving(true);
    try {
      const res = await apiFetch('/api/admin/distribution/defaults', {
        method: 'PUT',
        body: JSON.stringify({
          shares: defaultDraft.map((s) => ({
            memberId: s.memberId,
            percentage: Number(s.percentage),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDefaultErr(data.error || 'Could not update default percentages.');
      } else {
        setDefaultMsg('Default percentages updated. Existing historical projects remain unchanged.');
        await onReload();
      }
    } finally {
      setDefaultSaving(false);
    }
  }

  async function saveOrderRules(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrder) return;
    setOrderErr('');
    setOrderMsg('');
    if (!orderValidation.valid) {
      setOrderErr(orderValidation.error || 'Invalid percentage total.');
      return;
    }
    setOrderSaving(true);
    try {
      const res = await apiFetch(`/api/admin/distribution/order/${selectedOrder.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          mode: orderMode,
          shares: (orderMode === 'default' ? defaultDistribution : orderDraft).map((s) => ({
            memberId: s.memberId,
            percentage: Number(s.percentage),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrderErr(data.error || 'Could not update project distribution.');
      } else {
        setOrderMsg(`Net-profit distribution saved for ${selectedOrder.orderNumber}.`);
        await onReload();
      }
    } finally {
      setOrderSaving(false);
    }
  }

  async function approveReview(orderId: number) {
    const res = await apiFetch(`/api/admin/distribution/order/${orderId}/approve-review`, {
      method: 'POST',
    });
    if (res.ok) await onReload();
  }

  async function submitPayout(e: React.FormEvent) {
    e.preventDefault();
    setPayoutErr('');
    const resolvedMemberId = Number(payoutMemberId || teamMembers[0]?.id || 0);
    const numericAmount = Number(payoutAmount);
    if (!Number.isInteger(resolvedMemberId) || resolvedMemberId <= 0) {
      setPayoutErr('Select a valid team member.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setPayoutErr('Payout amount must be greater than 0.');
      return;
    }
    if (!payoutDate || payoutDate.trim().length < 4) {
      setPayoutErr('Select a valid payout date.');
      return;
    }

    setPayoutSaving(true);
    try {
      const res = await apiFetch('/api/admin/payouts', {
        method: 'POST',
        body: JSON.stringify({
          memberId: resolvedMemberId,
          orderId: payoutOrderId ? Number(payoutOrderId) : null,
          amount: numericAmount,
          paymentMethod: payoutMethod,
          payoutDate,
          notes: payoutNotes.trim(),
        }),
      });
      if (res.ok) {
        setShowPayoutModal(false);
        setPayoutAmount('');
        setPayoutNotes('');
        await onReload();
      } else {
        const data = await res.json().catch(() => ({}));
        setPayoutErr(data.error || 'Could not record payout.');
      }
    } finally {
      setPayoutSaving(false);
    }
  }

  // Per-member totals across earned vs paid out
  const memberSummaries = React.useMemo(() => {
    const visibleMembers =
      user.role === 'Team Member' && user.teamMemberId
        ? teamMembers.filter((m) => m.id === user.teamMemberId)
        : teamMembers;

    return visibleMembers.map((m) => {
      const mEarnings = teamEarnings.filter((e) => e.memberId === m.id);
      const totalEarned = mEarnings.reduce((s, e) => s + Number(e.earnedAmount || 0), 0);
      const finalizedEarned = mEarnings
        .filter((e) => e.status === 'Finalized')
        .reduce((s, e) => s + Number(e.earnedAmount || 0), 0);
      const totalPaidOut = teamPayouts
        .filter((p) => p.memberId === m.id)
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      return {
        member: m,
        totalEarned,
        finalizedEarned,
        provisionalEarned: totalEarned - finalizedEarned,
        totalPaidOut,
        pendingPayout: Math.max(0, totalEarned - totalPaidOut),
      };
    });
  }, [teamMembers, teamEarnings, teamPayouts, user]);

  return (
    <div className="space-y-8">
      {/* Member Net-Profit Earnings Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Team Profit Split & Payouts (সহজ লাভ বণ্টন)
          </h2>
          <p className="text-xs text-[#A6A290]">
            Net Profit = Client Received − Project Expenses · প্রত্যেকের শেয়ার % অনুযায়ী অটো হিসাব হয়।
          </p>
        </div>
        {canManageFinance && teamMembers.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setPayoutOrderId('');
              setPayoutAmount('');
              setPayoutErr('');
              setShowPayoutModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(214,82,44,0.40)] px-4 py-2 text-sm font-medium text-white"
          >
            <Wallet className="h-4 w-4" />
            <span>Record Member Payout</span>
          </button>
        )}
      </div>

      {/* Plain-Language 3-Step Profit Split Guide */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#A6A290]/20 bg-[#181715]/80 p-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#A6A290]/14 bg-[#111111]/70 p-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7DB3A6]">
            Step 1 · Net Profit
          </span>
          <p className="mt-1 text-xs text-[#F2EFE9]">
            ক্লায়েন্টের পেমেন্ট থেকে প্রজেক্ট খরচ বাদ দিয়ে আসল লাভ (Net Profit) বের হয়।
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/14 bg-[#111111]/70 p-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E8704D]">
            Step 2 · Member Share %
          </span>
          <p className="mt-1 text-xs text-[#F2EFE9]">
            নিচে ডিফল্ট % সেট করুন বা “Equal Split” চাপে সব মেম্বারে সমান ভাগ করে দিন।
          </p>
        </div>
        <div className="rounded-xl border border-[#A6A290]/14 bg-[#111111]/70 p-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            Step 3 · Pay Due
          </span>
          <p className="mt-1 text-xs text-[#F2EFE9]">
            টাকা বুঝিয়ে দিলে কার্ডের “Pay Due” বাটনে ক্লিক করে Payout এন্ট্রি দিন।
          </p>
        </div>
      </div>

      {memberSummaries.length === 0 ? (
        <div className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-8 text-center text-xs text-[#A6A290]">
          এখনো কোনো টিম মেম্বার যোগ করা হয়নি। <span className="text-white font-medium">Team Management</span> থেকে মেম্বার যোগ করলে এখানে শেয়ার % সেট করতে পারবেন।
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {memberSummaries.map((s) => (
            <div key={s.member.id} className="flex flex-col justify-between rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-5">
              <div>
                <p className="font-display text-base font-semibold text-white">{s.member.name}</p>
                <p className="text-xs text-[#7DB3A6]">{s.member.designation}</p>
                <div className="mt-4 space-y-1.5 border-t border-[#A6A290]/14 pt-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#A6A290]">Earned Share</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {formatMoney(s.totalEarned, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#A6A290]">Confirmed (Full Paid)</span>
                    <span className="font-mono text-white/90 tabular-nums">
                      {formatMoney(s.finalizedEarned, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#A6A290]">In Progress (Partial)</span>
                    <span className="font-mono text-[#A6A290] tabular-nums">
                      {formatMoney(s.provisionalEarned, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#A6A290]">Already Paid</span>
                    <span className="font-mono text-emerald-400 tabular-nums">
                      {formatMoney(s.totalPaidOut, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#A6A290]/14 pt-1.5">
                    <span className="text-[#A6A290]">Due to Pay</span>
                    <span className="font-mono font-semibold text-amber-400 tabular-nums">
                      {formatMoney(s.pendingPayout, currency)}
                    </span>
                  </div>
                </div>
              </div>
              {canManageFinance && s.pendingPayout > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPayoutMemberId(s.member.id);
                    setPayoutOrderId('');
                    setPayoutAmount(String(s.pendingPayout));
                    setPayoutErr('');
                    setShowPayoutModal(true);
                  }}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>Pay Due ({formatMoney(s.pendingPayout, currency)})</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {canManageFinance && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Option 1: Fixed Default Percentages */}
          <form
            onSubmit={saveDefaultRules}
            className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-6 lg:col-span-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Default Team Share %
                </h3>
                <p className="mt-1 text-xs text-[#A6A290]">
                  নতুন অর্ডারের জন্য অটো ব্যবহার হবে (পুরোনো অর্ডার বদলাবে না)।
                </p>
              </div>
              {defaultDraft.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDefaultDraft((prev) => splitPercentagesEqually(prev))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#5C9688]/40 bg-[#5C9688]/15 px-2.5 py-1 text-[11px] font-medium text-[#7DB3A6] hover:bg-[#5C9688]/25"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Equal Split</span>
                </button>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {defaultDraft.length === 0 ? (
                <p className="rounded-lg border border-[#A6A290]/14 bg-[#111111]/75 px-3 py-4 text-center text-xs text-[#A6A290]">
                  No team members configured yet.
                </p>
              ) : (
                defaultDraft.map((item, idx) => (
                  <div key={item.memberId} className="flex items-center justify-between gap-3">
                    <span className="text-sm text-white">
                      {teamMembers.find((m) => m.id === item.memberId)?.name || item.memberName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        aria-label={`Default percentage for ${item.memberName}`}
                        value={item.percentage}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setDefaultDraft((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, percentage: val } : row))
                          );
                        }}
                        className="w-24 rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-1.5 text-right font-mono text-sm text-white"
                      />
                      <span className="text-xs text-[#A6A290]">%</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#A6A290]/20 pt-3 text-xs">
              <span className="text-[#A6A290]">Allocated / Studio Keep</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  defaultValidation.valid ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {defaultValidation.totalPercentage}% / {defaultValidation.unallocatedPercentage}%
              </span>
            </div>

            {defaultErr && <p className="mt-2 text-xs text-red-400">{defaultErr}</p>}
            {defaultMsg && <p className="mt-2 text-xs text-emerald-400">{defaultMsg}</p>}

            <button
              type="submit"
              disabled={!defaultValidation.valid || defaultDraft.length === 0 || defaultSaving}
              className="rsa-btn-3d-glass mt-4 inline-flex w-full items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {defaultSaving ? <Spinner size="xs" label="Saving..." /> : 'Save Default Share %'}
            </button>
          </form>

          {/* Option 2: Project-Specific Distribution Override */}
          <form
            onSubmit={saveOrderRules}
            className="rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-6 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Project Profit Calculator & Custom Split
                </h3>
                <p className="mt-0.5 text-xs text-[#A6A290]">
                  কোনো প্রজেক্টের জন্য আলাদা % দিতে চাইলে অর্ডার সিলেক্ট করে সেভ করুন।
                </p>
              </div>
              <select
                aria-label="Select order for revenue distribution"
                value={selectedOrder?.id || ''}
                onChange={(e) => setSelectedOrderId(Number(e.target.value))}
                disabled={orders.length === 0}
                className="rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-xs text-white disabled:opacity-60"
              >
                {orders.length === 0 ? (
                  <option value="">No orders yet</option>
                ) : (
                  orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.projectName}
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedRule?.needsReview && selectedOrder && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Order financials changed since last review. Verify updated net profit basis.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => approveReview(selectedOrder.id)}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1 font-medium text-black"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Mark Reviewed</span>
                </button>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOrderMode('default')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    orderMode === 'default'
                      ? 'rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(214,82,44,0.40)] text-white'
                      : 'border border-[#A6A290]/20 text-[#A6A290]'
                  }`}
                >
                  Use Default Rules
                </button>
                <button
                  type="button"
                  onClick={() => setOrderMode('custom')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    orderMode === 'custom'
                      ? 'rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(214,82,44,0.40)] text-white'
                      : 'border border-[#A6A290]/20 text-[#A6A290]'
                  }`}
                >
                  Custom Project Split
                </button>
              </div>
              {orderMode === 'custom' && orderDraft.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOrderDraft((prev) => splitPercentagesEqually(prev))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#5C9688]/40 bg-[#5C9688]/15 px-2.5 py-1 text-[11px] font-medium text-[#7DB3A6] hover:bg-[#5C9688]/25"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Equal Split</span>
                </button>
              )}
            </div>

            {livePreview && (
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#A6A290]/20 bg-[#111111]/90 p-4 sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-[#A6A290]">Received Revenue</span>
                  <p className="font-mono text-sm font-semibold text-white tabular-nums">
                    {formatMoney(livePreview.receivedRevenue, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#A6A290]">Project Expenses</span>
                  <p className="font-mono text-sm font-semibold text-amber-400 tabular-nums">
                    {formatMoney(livePreview.applicableExpenses, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#A6A290]">Net Profit</span>
                  <p className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                    {formatMoney(livePreview.netProfit, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#A6A290]">Status</span>
                  <p className="font-mono text-sm font-semibold text-[#7DB3A6]">
                    {livePreview.status}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-2.5">
              {(orderMode === 'default' ? defaultDistribution : orderDraft).map((item, idx) => {
                const memberName =
                  teamMembers.find((m) => m.id === item.memberId)?.name || item.memberName;
                const earned =
                  livePreview?.memberAllocations.find((a) => a.memberId === item.memberId)
                    ?.earnedAmount || 0;
                return (
                  <div
                    key={item.memberId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#A6A290]/14 bg-[#111111]/75 px-3.5 py-2"
                  >
                    <span className="text-sm text-white">{memberName}</span>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          disabled={orderMode === 'default'}
                          aria-label={`Project percentage for ${memberName}`}
                          value={item.percentage}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setOrderDraft((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, percentage: val } : r))
                            );
                          }}
                          className="w-20 rounded border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl px-2 py-1 text-right font-mono text-xs text-white disabled:opacity-60"
                        />
                        <span className="text-xs text-[#A6A290]">%</span>
                      </div>
                      <span className="w-28 text-right font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                        {formatMoney(earned, currency)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {livePreview && livePreview.unallocatedProfit > 0 && (
              <p className="mt-3 text-xs text-amber-300 tabular-nums">
                Studio Reserve ({livePreview.unallocatedPercentage}%):{' '}
                {formatMoney(livePreview.unallocatedProfit, currency)}
              </p>
            )}
            {orderErr && <p className="mt-2 text-xs text-red-400">{orderErr}</p>}
            {orderMsg && <p className="mt-2 text-xs text-emerald-400">{orderMsg}</p>}

            <button
              type="submit"
              disabled={!orderValidation.valid || !selectedOrder || teamMembers.length === 0 || orderSaving}
              className="rsa-cta-gradient mt-4 inline-flex w-full items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {orderSaving ? <Spinner size="xs" label="Saving..." /> : 'Save & Apply Project Split'}
            </button>
          </form>
        </div>
      )}

      {/* Project-Wise Member Earnings & Payout History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl">
          <div className="border-b border-[#A6A290]/20 px-5 py-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Project-Wise Earnings Ledger
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#A6A290]/20 text-[#A6A290]">
              <tr>
                <th className="px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">Member</th>
                <th className="px-4 py-2.5 text-right">Share</th>
                <th className="px-4 py-2.5 text-right">Net Profit Basis</th>
                <th className="px-4 py-2.5 text-right">Earned</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A6A290]/12">
              {teamEarnings.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 font-mono text-[#7DB3A6]">{e.orderNumber}</td>
                  <td className="px-4 py-2.5 text-white">{e.memberName}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#A6A290] tabular-nums">
                    {e.percentage}%
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#A6A290] tabular-nums">
                    {formatMoney(e.netProfitBasis, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                    {formatMoney(e.earnedAmount, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-white/80">{e.status}</td>
                </tr>
              ))}
              {teamEarnings.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#A6A290]">
                    No earnings calculated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl">
          <div className="border-b border-[#A6A290]/20 px-5 py-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Member Payout History (Recorded Separately)
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#A6A290]/20 text-[#A6A290]">
              <tr>
                <th className="px-4 py-2.5">Payout ID</th>
                <th className="px-4 py-2.5">Member</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A6A290]/12">
              {teamPayouts.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-mono text-[#7DB3A6]">{p.payoutCode}</td>
                  <td className="px-4 py-2.5 text-white">{p.memberName}</td>
                  <td className="px-4 py-2.5 font-mono text-[#A6A290] tabular-nums">
                    {p.payoutDate}
                  </td>
                  <td className="px-4 py-2.5 text-[#A6A290]">{p.paymentMethod}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-white tabular-nums">
                    {formatMoney(p.amount, currency)}
                  </td>
                </tr>
              ))}
              {teamPayouts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#A6A290]">
                    No payouts recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showPayoutModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#A6A290]/20 bg-[#181715]/85 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-[#A6A290]/20 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">Record Member Payout</h3>
              <button type="button" onClick={() => setShowPayoutModal(false)} className="text-[#A6A290]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitPayout} className="mt-4 space-y-3">
              {payoutErr && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {payoutErr}
                </div>
              )}
              <select
                value={payoutMemberId}
                onChange={(e) => setPayoutMemberId(Number(e.target.value))}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
              >
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <select
                value={payoutOrderId}
                onChange={(e) => setPayoutOrderId(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
              >
                <option value="">General Earnings Settlement</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.projectName}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                placeholder={`Payout Amount (${currency}) *`}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 font-mono text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={payoutDate}
                  onChange={(e) => setPayoutDate(e.target.value)}
                  className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
                />
              </div>
              <input
                type="text"
                placeholder="Payout reference / notes"
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
                className="w-full rounded-lg border border-[#A6A290]/20 bg-[#111111]/90 px-3 py-2 text-sm text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowPayoutModal(false)} className="rounded-lg border border-[#A6A290]/20 px-4 py-2 text-sm text-[#A6A290]">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payoutSaving}
                  className="rsa-cta-gradient inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {payoutSaving ? <Spinner size="xs" label="Saving..." /> : 'Record Payout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
