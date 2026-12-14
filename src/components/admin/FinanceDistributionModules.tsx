import React from 'react';
import { AlertTriangle, CheckCircle2, Plus, Receipt, Trash2, Wallet, X } from 'lucide-react';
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
  const [error, setError] = React.useState('');

  const totalPaid = incomeTransactions
    .filter((tx) => tx.paymentStatus === 'Paid')
    .reduce((s, tx) => s + tx.amount, 0);

  React.useEffect(() => {
    if (orders.length > 0 && !orders.some((o) => o.id === orderId)) {
      setOrderId(orders[0].id);
    }
  }, [orders, orderId]);

  async function handleAddIncome(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const resolvedOrderId = Number(orderId || orders[0]?.id || 0);
    const numericAmount = Number(amount);
    if (!Number.isInteger(resolvedOrderId) || resolvedOrderId <= 0) {
      setError('Select a valid order before recording a payment.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Payment amount must be greater than 0.');
      return;
    }
    if (!transactionDate || transactionDate.trim().length < 4) {
      setError('Select a valid payment date.');
      return;
    }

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
    } else {
      setShowAdd(false);
      setAmount('');
      setNotes('');
      await onReload();
    }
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl px-5 py-3">
          <span className="text-xs text-[#BEB4D6]">Verified Received Income (Paid Only)</span>
          <p className="mt-0.5 font-mono text-xl font-semibold text-emerald-400 tabular-nums">
            {formatMoney(totalPaid, currency)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOrderId(orders[0]?.id || 0);
            setShowAdd(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] px-4 py-2 text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Record Payment</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 text-xs text-[#BEB4D6]">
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
          <tbody className="divide-y divide-white/8">
            {incomeTransactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-3 font-mono text-xs text-[#22D3EE] tabular-nums">
                  {tx.transactionCode}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{tx.orderNumber}</p>
                  <p className="text-xs text-[#BEB4D6]">{tx.clientName}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#BEB4D6]">{tx.paymentMethod}</td>
                <td className="px-4 py-3 font-mono text-xs text-[#BEB4D6] tabular-nums">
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
                    className={`rounded-md border border-white/10 bg-[#0A071A]/85 px-2 py-1 text-xs ${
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
                    className="rounded-md border border-white/10 p-1.5 text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {incomeTransactions.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#BEB4D6]">
                  No income transactions recorded yet. Click “Record Payment” after creating an order.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                Record Client Payment
              </h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-[#BEB4D6]">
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
                <label className="mb-1 block text-xs text-[#BEB4D6]">Order *</label>
                <select
                  required
                  value={orders.length > 0 ? orderId : ''}
                  onChange={(e) => setOrderId(Number(e.target.value))}
                  disabled={orders.length === 0}
                  className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white disabled:opacity-60"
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
                  <label className="mb-1 block text-xs text-[#BEB4D6]">Amount ({currency}) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 font-mono text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#BEB4D6]">Date *</label>
                  <input
                    type="date"
                    required
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#BEB4D6]">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#BEB4D6]">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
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
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#BEB4D6]">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={orders.length === 0}
                  className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  Save Payment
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
  const [error, setError] = React.useState('');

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
    const trimmedTitle = title.trim();
    const numericAmount = Number(amount);
    if (trimmedTitle.length < 2) {
      setError('Expense title must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      setError('Enter a valid expense amount.');
      return;
    }
    if (!expenseDate || expenseDate.trim().length < 4) {
      setError('Select a valid expense date.');
      return;
    }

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
      await onReload();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Could not record expense.');
    }
  }

  async function handleDelete(id: number) {
    const res = await apiFetch(`/api/admin/expenses/${id}`, { method: 'DELETE' });
    if (res.ok) await onReload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search expense, code, order..."
            className="w-60 rounded-lg border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl px-3 py-2 text-sm text-white"
          />
          <select
            aria-label="Filter expenses by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl px-3 py-2 text-sm text-white"
          >
            <option value="All">All 10 Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] px-4 py-2 text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Add Expense</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 text-xs text-[#BEB4D6]">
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
          <tbody className="divide-y divide-white/8">
            {filtered.map((exp) => (
              <tr key={exp.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-3 font-mono text-xs text-[#22D3EE] tabular-nums">
                  {exp.expenseCode}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{exp.title}</p>
                  <p className="text-xs text-[#BEB4D6]">
                    {exp.description || exp.paymentMethod}
                    {exp.receiptName ? ` · Receipt: ${exp.receiptName}` : ''}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs text-[#BEB4D6]">{exp.category}</td>
                <td className="px-4 py-3 font-mono text-xs text-white/80">
                  {exp.orderNumber || 'Studio Overhead'}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-[#BEB4D6] tabular-nums">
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
                    className="rounded-md border border-white/10 p-1.5 text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#BEB4D6]">
                  {expenses.length === 0
                    ? 'No expenses recorded yet. Click “Add Expense” to log studio or project expenses.'
                    : 'No expenses match your search or category filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">Record Business Expense</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-[#BEB4D6]">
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
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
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
                  className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
                />
                <select
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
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
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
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
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
              />
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs text-[#BEB4D6]">
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Receipt Attachment (Optional)</span>
                </label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleReceiptUpload}
                  className="w-full text-xs text-[#BEB4D6]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#BEB4D6]">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] px-4 py-2 text-sm font-medium text-white">
                  Save Expense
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Financial Ledger Summary
          </h2>
          <p className="text-xs text-[#BEB4D6]">
            Net Business Profit = Total Received Revenue − Total Business Expenses (Unpaid invoices excluded)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-1.5 text-xs text-white"
          />
          <span className="text-xs text-[#BEB4D6]">to</span>
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-1.5 text-xs text-white"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#BEB4D6] hover:text-white"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-5">
          <p className="text-xs text-[#BEB4D6]">Total Agreed Project Value</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(summary.totalProjectValue, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-5">
          <p className="text-xs text-[#BEB4D6]">Total Received Revenue</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#22D3EE] tabular-nums">
            {formatMoney(summary.totalReceivedRevenue, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-5">
          <p className="text-xs text-[#BEB4D6]">Outstanding Client Payments</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {formatMoney(summary.outstandingPayments, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-5">
          <p className="text-xs text-[#BEB4D6]">Total Business Expenses</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(summary.totalBusinessExpenses, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-5">
          <p className="text-xs text-[#BEB4D6]">Total Marketing & Ad Expenses</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(summary.totalMarketingExpenses, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-5">
          <p className="text-xs text-[#BEB4D6]">Net Business Profit</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              summary.netBusinessProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatMoney(summary.netBusinessProfit, currency)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl">
        <div className="border-b border-white/10 px-5 py-3">
          <h3 className="font-display text-sm font-semibold text-white">Project-Wise Profit Ledger</h3>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 text-xs text-[#BEB4D6]">
            <tr>
              <th className="px-4 py-3 font-medium">Order #</th>
              <th className="px-4 py-3 font-medium">Project</th>
              <th className="px-4 py-3 text-right font-medium">Agreed</th>
              <th className="px-4 py-3 text-right font-medium">Received</th>
              <th className="px-4 py-3 text-right font-medium">Expenses</th>
              <th className="px-4 py-3 text-right font-medium">Project Net Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {orders.map((o) => {
              const recv = o.amountReceived || 0;
              const exp = o.applicableExpenses || 0;
              const net = recv - exp;
              return (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono text-xs text-[#22D3EE]">{o.orderNumber}</td>
                  <td className="px-4 py-3 text-white">{o.projectName}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-[#BEB4D6] tabular-nums">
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
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#BEB4D6]">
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

  const [selectedOrderId, setSelectedOrderId] = React.useState<number>(orders[0]?.id || 0);
  const [orderMode, setOrderMode] = React.useState<'default' | 'custom'>('default');
  const [orderDraft, setOrderDraft] = React.useState<DistributionShare[]>(defaultDistribution);
  const [orderMsg, setOrderMsg] = React.useState('');
  const [orderErr, setOrderErr] = React.useState('');

  // Payout modal
  const [showPayoutModal, setShowPayoutModal] = React.useState(false);
  const [payoutMemberId, setPayoutMemberId] = React.useState<number>(teamMembers[0]?.id || 1);
  const [payoutOrderId, setPayoutOrderId] = React.useState<string>('');
  const [payoutAmount, setPayoutAmount] = React.useState('');
  const [payoutMethod, setPayoutMethod] = React.useState<PaymentMethod>('Bank Transfer');
  const [payoutDate, setPayoutDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [payoutNotes, setPayoutNotes] = React.useState('');
  const [payoutErr, setPayoutErr] = React.useState('');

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
            Team Net Profit Revenue Distribution
          </h2>
          <p className="text-xs text-[#BEB4D6]">
            Mandatory Basis: Member Earnings = (Project Received Revenue − Applicable Expenses) × Member %
          </p>
        </div>
        {canManageFinance && teamMembers.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPayoutModal(true)}
            className="inline-flex items-center gap-2 rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] px-4 py-2 text-sm font-medium text-white"
          >
            <Wallet className="h-4 w-4" />
            <span>Record Member Payout</span>
          </button>
        )}
      </div>

      {memberSummaries.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-8 text-center text-xs text-[#BEB4D6]">
          No employees or team members added yet. Add members in <span className="text-white font-medium">Team Management</span> to configure profit-sharing percentages and track payouts.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {memberSummaries.map((s) => (
            <div key={s.member.id} className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-5">
              <p className="font-display text-base font-semibold text-white">{s.member.name}</p>
              <p className="text-xs text-[#22D3EE]">{s.member.designation}</p>
              <div className="mt-4 space-y-1.5 border-t border-white/8 pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#BEB4D6]">Calculated Share</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {formatMoney(s.totalEarned, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#BEB4D6]">Finalized Earnings</span>
                  <span className="font-mono text-white/90 tabular-nums">
                    {formatMoney(s.finalizedEarned, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#BEB4D6]">Provisional Earnings</span>
                  <span className="font-mono text-[#BEB4D6] tabular-nums">
                    {formatMoney(s.provisionalEarned, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#BEB4D6]">Paid Out</span>
                  <span className="font-mono text-emerald-400 tabular-nums">
                    {formatMoney(s.totalPaidOut, currency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/8 pt-1.5">
                  <span className="text-[#BEB4D6]">Pending Payout</span>
                  <span className="font-mono font-semibold text-amber-400 tabular-nums">
                    {formatMoney(s.pendingPayout, currency)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {canManageFinance && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Option 1: Fixed Default Percentages */}
          <form
            onSubmit={saveDefaultRules}
            className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-6 lg:col-span-5"
          >
            <h3 className="font-display text-base font-semibold text-white">
              Option 1: Default Studio Percentages
            </h3>
            <p className="mt-1 text-xs text-[#BEB4D6]">
              Applied automatically to newly created orders. Updating defaults never alters historical project distributions.
            </p>

            <div className="mt-4 space-y-3">
              {defaultDraft.length === 0 ? (
                <p className="rounded-lg border border-white/8 bg-[#0A071A]/65 px-3 py-4 text-center text-xs text-[#BEB4D6]">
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
                        step="0.5"
                        aria-label={`Default percentage for ${item.memberName}`}
                        value={item.percentage}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setDefaultDraft((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, percentage: val } : row))
                          );
                        }}
                        className="w-24 rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-1.5 text-right font-mono text-sm text-white"
                      />
                      <span className="text-xs text-[#BEB4D6]">%</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
              <span className="text-[#BEB4D6]">Allocated / Unallocated</span>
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
              disabled={!defaultValidation.valid || defaultDraft.length === 0}
              className="mt-4 w-full rounded-lg border border-white/15 bg-[#0A071A]/85 px-4 py-2 text-sm font-medium text-white hover:border-[#22D3EE]/50 disabled:opacity-50"
            >
              Save Default Percentages
            </button>
          </form>

          {/* Option 2: Project-Specific Distribution Override */}
          <form
            onSubmit={saveOrderRules}
            className="rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-6 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Option 2: Project-Specific Distribution
                </h3>
                <p className="mt-0.5 text-xs text-[#BEB4D6]">
                  Override percentages for an individual project based on its actual net profit.
                </p>
              </div>
              <select
                aria-label="Select order for revenue distribution"
                value={selectedOrder?.id || ''}
                onChange={(e) => setSelectedOrderId(Number(e.target.value))}
                disabled={orders.length === 0}
                className="rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-xs text-white disabled:opacity-60"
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

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOrderMode('default')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  orderMode === 'default'
                    ? 'rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] text-white'
                    : 'border border-white/10 text-[#BEB4D6]'
                }`}
              >
                Use Default Rules
              </button>
              <button
                type="button"
                onClick={() => setOrderMode('custom')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  orderMode === 'custom'
                    ? 'rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] text-white'
                    : 'border border-white/10 text-[#BEB4D6]'
                }`}
              >
                Custom Project Override
              </button>
            </div>

            {livePreview && (
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#0A071A]/85 p-4 sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-[#BEB4D6]">Received Revenue</span>
                  <p className="font-mono text-sm font-semibold text-white tabular-nums">
                    {formatMoney(livePreview.receivedRevenue, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#BEB4D6]">Project Expenses</span>
                  <p className="font-mono text-sm font-semibold text-amber-400 tabular-nums">
                    {formatMoney(livePreview.applicableExpenses, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#BEB4D6]">Net Profit</span>
                  <p className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                    {formatMoney(livePreview.netProfit, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#BEB4D6]">Distribution Status</span>
                  <p className="font-mono text-sm font-semibold text-[#22D3EE]">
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
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#0A071A]/65 px-3.5 py-2"
                  >
                    <span className="text-sm text-white">{memberName}</span>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          disabled={orderMode === 'default'}
                          aria-label={`Project percentage for ${memberName}`}
                          value={item.percentage}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setOrderDraft((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, percentage: val } : r))
                            );
                          }}
                          className="w-20 rounded border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl px-2 py-1 text-right font-mono text-xs text-white disabled:opacity-60"
                        />
                        <span className="text-xs text-[#BEB4D6]">%</span>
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
                Unallocated Net Profit ({livePreview.unallocatedPercentage}%):{' '}
                {formatMoney(livePreview.unallocatedProfit, currency)}
              </p>
            )}
            {orderErr && <p className="mt-2 text-xs text-red-400">{orderErr}</p>}
            {orderMsg && <p className="mt-2 text-xs text-emerald-400">{orderMsg}</p>}

            <button
              type="submit"
              disabled={!orderValidation.valid || !selectedOrder || teamMembers.length === 0}
              className="mt-4 w-full rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Save & Apply Project Distribution
            </button>
          </form>
        </div>
      )}

      {/* Project-Wise Member Earnings & Payout History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl">
          <div className="border-b border-white/10 px-5 py-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Project-Wise Earnings Ledger
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#BEB4D6]">
              <tr>
                <th className="px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">Member</th>
                <th className="px-4 py-2.5 text-right">Share</th>
                <th className="px-4 py-2.5 text-right">Net Profit Basis</th>
                <th className="px-4 py-2.5 text-right">Earned</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {teamEarnings.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 font-mono text-[#22D3EE]">{e.orderNumber}</td>
                  <td className="px-4 py-2.5 text-white">{e.memberName}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#BEB4D6] tabular-nums">
                    {e.percentage}%
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#BEB4D6] tabular-nums">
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
                  <td colSpan={6} className="px-4 py-6 text-center text-[#BEB4D6]">
                    No earnings calculated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl">
          <div className="border-b border-white/10 px-5 py-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Member Payout History (Recorded Separately)
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#BEB4D6]">
              <tr>
                <th className="px-4 py-2.5">Payout ID</th>
                <th className="px-4 py-2.5">Member</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {teamPayouts.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-mono text-[#22D3EE]">{p.payoutCode}</td>
                  <td className="px-4 py-2.5 text-white">{p.memberName}</td>
                  <td className="px-4 py-2.5 font-mono text-[#BEB4D6] tabular-nums">
                    {p.payoutDate}
                  </td>
                  <td className="px-4 py-2.5 text-[#BEB4D6]">{p.paymentMethod}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-white tabular-nums">
                    {formatMoney(p.amount, currency)}
                  </td>
                </tr>
              ))}
              {teamPayouts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#BEB4D6]">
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
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#130C2E]/75 backdrop-blur-xl p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">Record Member Payout</h3>
              <button type="button" onClick={() => setShowPayoutModal(false)} className="text-[#BEB4D6]">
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
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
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
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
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
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 font-mono text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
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
                  className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
                />
              </div>
              <input
                type="text"
                placeholder="Payout reference / notes"
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0A071A]/85 px-3 py-2 text-sm text-white"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowPayoutModal(false)} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#BEB4D6]">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg rsa-cta-gradient shadow-[0_8px_24px_-6px_rgba(168,85,247,0.45)] px-4 py-2 text-sm font-medium text-white">
                  Record Payout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
