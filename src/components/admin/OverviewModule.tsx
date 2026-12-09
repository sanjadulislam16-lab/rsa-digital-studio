import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AuthUser,
  ClientInquiry,
  ExpenseRecord,
  IncomeTransaction,
  MeetingRecord,
  OrderRecord,
  TeamEarningRecord,
} from '../../types/studio';
import type { CompanyFinancialSummary } from '../../lib/finance';

interface OverviewModuleProps {
  user: AuthUser;
  currency: string;
  orders: OrderRecord[];
  incomeTransactions: IncomeTransaction[];
  expenses: ExpenseRecord[];
  meetings: MeetingRecord[];
  inquiries: ClientInquiry[];
  teamEarnings: TeamEarningRecord[];
  financialSummary: CompanyFinancialSummary | null;
  onNavigateSection: (section: string) => void;
}

const CHART_COLORS = ['#A855F7', '#8B5CF6', '#22C55E', '#F59E0B', '#EC4899', '#06B6D4'];

export function formatMoney(amount: number, currency = '৳'): string {
  return `${currency}${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function OverviewModule({
  user,
  currency,
  orders,
  incomeTransactions,
  expenses,
  meetings,
  inquiries,
  teamEarnings,
  financialSummary,
  onNavigateSection,
}: OverviewModuleProps) {
  const canViewFinance = user.role === 'Super Admin' || user.role === 'Finance Manager';
  const canViewOps = user.role === 'Super Admin' || user.role === 'Admin / Manager';

  const activeProjects = orders.filter(
    (o) => o.status === 'In Progress' || o.status === 'Under Review'
  ).length;
  const completedProjects = orders.filter((o) => o.status === 'Completed').length;
  const pendingOrders = orders.filter(
    (o) => o.status === 'New' || o.status === 'Pending'
  ).length;
  const upcomingMeetings = meetings.filter(
    (m) => m.status === 'Requested' || m.status === 'Confirmed' || m.status === 'Suggested Alternative'
  );
  const newInquiries = inquiries.filter((i) => i.status === 'New').length;

  // Monthly Revenue, Expenses, Net Profit series
  const monthlySeries = React.useMemo(() => {
    const map = new Map<string, { month: string; revenue: number; expenses: number; profit: number }>();

    incomeTransactions
      .filter((tx) => tx.paymentStatus === 'Paid')
      .forEach((tx) => {
        const month = (tx.transactionDate || '').slice(0, 7) || 'Unknown';
        const curr = map.get(month) || { month, revenue: 0, expenses: 0, profit: 0 };
        curr.revenue += Number(tx.amount || 0);
        curr.profit = curr.revenue - curr.expenses;
        map.set(month, curr);
      });

    expenses.forEach((exp) => {
      const month = (exp.expenseDate || '').slice(0, 7) || 'Unknown';
      const curr = map.get(month) || { month, revenue: 0, expenses: 0, profit: 0 };
      curr.expenses += Number(exp.amount || 0);
      curr.profit = curr.revenue - curr.expenses;
      map.set(month, curr);
    });

    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [incomeTransactions, expenses]);

  const serviceBreakdown = React.useMemo(() => {
    const map = new Map<string, number>();
    orders.forEach((o) => {
      map.set(o.serviceCategory, (map.get(o.serviceCategory) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [orders]);

  const expenseBreakdown = React.useMemo(() => {
    const map = new Map<string, number>();
    expenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) || 0) + Number(e.amount || 0));
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [expenses]);

  const myEarningsTotal = React.useMemo(
    () => teamEarnings.reduce((s, e) => s + Number(e.earnedAmount || 0), 0),
    [teamEarnings]
  );

  return (
    <div className="space-y-8">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
          <p className="text-xs text-[#BEB4D6]">Total Orders</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {orders.length}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
          <p className="text-xs text-[#BEB4D6]">Active Projects</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-[#A855F7] tabular-nums">
            {activeProjects}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
          <p className="text-xs text-[#BEB4D6]">Completed Projects</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-emerald-400 tabular-nums">
            {completedProjects}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
          <p className="text-xs text-[#BEB4D6]">Pending Orders</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-amber-400 tabular-nums">
            {pendingOrders}
          </p>
        </div>

        {canViewFinance && financialSummary && (
          <>
            <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
              <p className="text-xs text-[#BEB4D6]">Total Received Income</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-white tabular-nums">
                {formatMoney(financialSummary.totalReceivedRevenue, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
              <p className="text-xs text-[#BEB4D6]">Total Expenses</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-white tabular-nums">
                {formatMoney(financialSummary.totalBusinessExpenses, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
              <p className="text-xs text-[#BEB4D6]">Marketing Expenses</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-white tabular-nums">
                {formatMoney(financialSummary.totalMarketingExpenses, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
              <p className="text-xs text-[#BEB4D6]">Net Business Profit</p>
              <p
                className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
                  financialSummary.netBusinessProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatMoney(financialSummary.netBusinessProfit, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
              <p className="text-xs text-[#BEB4D6]">Outstanding Payments</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-amber-400 tabular-nums">
                {formatMoney(financialSummary.outstandingPayments, currency)}
              </p>
            </div>
          </>
        )}

        {canViewOps && (
          <>
            <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
              <p className="text-xs text-[#BEB4D6]">Upcoming Meetings</p>
              <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
                {upcomingMeetings.length}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
              <p className="text-xs text-[#BEB4D6]">New Client Inquiries</p>
              <p className="mt-1.5 font-display text-2xl font-semibold text-[#A855F7] tabular-nums">
                {newInquiries}
              </p>
            </div>
          </>
        )}

        {user.role === 'Team Member' && (
          <div className="rounded-xl border border-white/10 bg-[#190D30] p-4">
            <p className="text-xs text-[#BEB4D6]">My Net-Profit Share</p>
            <p className="mt-1.5 font-mono text-xl font-semibold text-emerald-400 tabular-nums">
              {formatMoney(myEarningsTotal, currency)}
            </p>
          </div>
        )}
      </div>

      {/* Charts */}
      {canViewFinance && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-white/10 bg-[#190D30] p-6 lg:col-span-7">
            <h2 className="font-display text-base font-semibold text-white">
              Monthly Revenue, Expenses & Net Profit
            </h2>
            <p className="mt-0.5 text-xs text-[#BEB4D6]">
              Calculated strictly from paid income transactions and recorded expenses
            </p>
            <div className="mt-5 h-72 w-full">
              {monthlySeries.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#BEB4D6]">
                  No financial activity recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="month" stroke="#BEB4D6" fontSize={12} />
                    <YAxis stroke="#BEB4D6" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0E071B',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="revenue" name="Received Income" fill="#A855F7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="expenses" name="Expenses" fill="#F59E0B" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="profit" name="Net Profit" fill="#22C55E" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#190D30] p-6 lg:col-span-5">
            <h2 className="font-display text-base font-semibold text-white">
              Expense Categories & Service Mix
            </h2>
            <p className="mt-0.5 text-xs text-[#BEB4D6]">
              Distribution of studio expenditures across operating categories
            </p>
            <div className="mt-4 h-48 w-full">
              {expenseBreakdown.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#BEB4D6]">
                  No expenses logged yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={72}
                      isAnimationActive={false}
                    >
                      {expenseBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0E071B',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="mt-2 space-y-1.5 border-t border-white/10 pt-3">
              {expenseBreakdown.map((entry, idx) => (
                <div key={entry.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    <span className="truncate text-[#BEB4D6]">{entry.name}</span>
                  </div>
                  <span className="font-mono text-white tabular-nums shrink-0">
                    {formatMoney(entry.value, currency)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
              {serviceBreakdown.map((s) => (
                <div key={s.name} className="flex items-center justify-between text-xs">
                  <span className="text-[#BEB4D6]">{s.name}</span>
                  <span className="font-mono text-white tabular-nums">{s.count} projects</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Recent Operational Feeds */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#190D30] p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-base font-semibold text-white">Recent Orders</h3>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="text-xs font-medium text-[#A855F7] hover:underline"
            >
              Manage All
            </button>
          </div>
          <div className="mt-3 divide-y divide-white/8">
            {orders.slice(0, 5).map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{o.projectName}</p>
                  <p className="text-xs text-[#BEB4D6]">
                    {o.orderNumber} · {o.clientName} · {o.status}
                  </p>
                </div>
                {canViewFinance && (
                  <span className="font-mono text-xs text-white tabular-nums shrink-0">
                    {formatMoney(o.agreedAmount, currency)}
                  </span>
                )}
              </div>
            ))}
            {orders.length === 0 && (
              <p className="py-6 text-center text-sm text-[#BEB4D6]">No orders yet.</p>
            )}
          </div>
        </div>

        {canViewOps && (
          <div className="rounded-xl border border-white/10 bg-[#190D30] p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                Upcoming & Requested Meetings
              </h3>
              <button
                type="button"
                onClick={() => onNavigateSection('bookings')}
                className="text-xs font-medium text-[#A855F7] hover:underline"
              >
                Open Bookings
              </button>
            </div>
            <div className="mt-3 divide-y divide-white/8">
              {upcomingMeetings.slice(0, 5).map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{m.clientName}</p>
                    <p className="text-xs text-[#BEB4D6]">
                      {m.confirmedDate || m.requestedDate || 'Date TBD'}{' '}
                      {m.confirmedTime || m.requestedTime} · {m.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#A855F7] shrink-0">{m.status}</span>
                </div>
              ))}
              {upcomingMeetings.length === 0 && (
                <p className="py-6 text-center text-sm text-[#BEB4D6]">
                  No pending or upcoming meetings.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
