import React from 'react';
import { ArrowRight } from 'lucide-react';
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
import { Tilt3DCard } from '../public/Motion3DPrimitives';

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

const CHART_COLORS = ['#22D3EE', '#A855F7', '#EC4899', '#FB923C', '#10B981', '#6366F1'];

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

  const kpiCardClass =
    'rounded-2xl border border-white/[0.12] bg-[#130C2E]/75 p-5 backdrop-blur-xl shadow-[0_18px_45px_-22px_rgba(34,211,238,0.25)] transition-colors hover:border-[#22D3EE]/35';

  return (
    <div className="space-y-8">
      {/* 3D Interactive KPI Grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Tilt3DCard maxTilt={6} glareColor="rgba(34,211,238,0.22)" className={kpiCardClass}>
          <p className="text-xs font-medium text-[#B8B2D1]">Total Orders</p>
          <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {orders.length}
          </p>
        </Tilt3DCard>
        <Tilt3DCard maxTilt={6} glareColor="rgba(168,85,247,0.24)" className={kpiCardClass}>
          <p className="text-xs font-medium text-[#B8B2D1]">Active Projects</p>
          <p className="mt-2 font-display text-2xl font-bold text-[#A855F7] tabular-nums">
            {activeProjects}
          </p>
        </Tilt3DCard>
        <Tilt3DCard maxTilt={6} glareColor="rgba(16,185,129,0.22)" className={kpiCardClass}>
          <p className="text-xs font-medium text-[#B8B2D1]">Completed Projects</p>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-400 tabular-nums">
            {completedProjects}
          </p>
        </Tilt3DCard>
        <Tilt3DCard maxTilt={6} glareColor="rgba(251,146,60,0.22)" className={kpiCardClass}>
          <p className="text-xs font-medium text-[#B8B2D1]">Pending Orders</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-400 tabular-nums">
            {pendingOrders}
          </p>
        </Tilt3DCard>

        {canViewFinance && financialSummary && (
          <>
            <Tilt3DCard maxTilt={6} glareColor="rgba(34,211,238,0.24)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#B8B2D1]">Total Received Income</p>
              <p className="mt-2 font-mono text-xl font-bold text-[#22D3EE] tabular-nums">
                {formatMoney(financialSummary.totalReceivedRevenue, currency)}
              </p>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glareColor="rgba(236,72,153,0.22)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#B8B2D1]">Total Expenses</p>
              <p className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
                {formatMoney(financialSummary.totalBusinessExpenses, currency)}
              </p>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glareColor="rgba(168,85,247,0.22)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#B8B2D1]">Marketing Expenses</p>
              <p className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
                {formatMoney(financialSummary.totalMarketingExpenses, currency)}
              </p>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glareColor="rgba(16,185,129,0.24)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#B8B2D1]">Net Business Profit</p>
              <p
                className={`mt-2 font-mono text-xl font-bold tabular-nums ${
                  financialSummary.netBusinessProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatMoney(financialSummary.netBusinessProfit, currency)}
              </p>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glareColor="rgba(251,146,60,0.22)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#B8B2D1]">Outstanding Payments</p>
              <p className="mt-2 font-mono text-xl font-bold text-amber-400 tabular-nums">
                {formatMoney(financialSummary.outstandingPayments, currency)}
              </p>
            </Tilt3DCard>
          </>
        )}

        {canViewOps && (
          <>
            <Tilt3DCard maxTilt={6} glareColor="rgba(34,211,238,0.22)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#B8B2D1]">Upcoming Meetings</p>
              <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                {upcomingMeetings.length}
              </p>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glareColor="rgba(236,72,153,0.22)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#B8B2D1]">New Client Inquiries</p>
              <p className="mt-2 font-display text-2xl font-bold text-[#F472B6] tabular-nums">
                {newInquiries}
              </p>
            </Tilt3DCard>
          </>
        )}

        {user.role === 'Team Member' && (
          <Tilt3DCard maxTilt={6} glareColor="rgba(16,185,129,0.24)" className={kpiCardClass}>
            <p className="text-xs font-medium text-[#B8B2D1]">My Net-Profit Share</p>
            <p className="mt-2 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              {formatMoney(myEarningsTotal, currency)}
            </p>
          </Tilt3DCard>
        )}
      </div>

      {/* Charts */}
      {canViewFinance && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-white/[0.12] bg-[#130C2E]/75 p-6 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(124,58,237,0.3)] lg:col-span-7">
            <h2 className="font-display text-base font-bold text-white">
              Monthly Revenue, Expenses & Net Profit
            </h2>
            <p className="mt-0.5 text-xs text-[#B8B2D1]">
              Calculated strictly from paid income transactions and recorded expenses
            </p>
            <div className="mt-5 h-72 w-full">
              {monthlySeries.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#B8B2D1]">
                  No financial activity recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="month" stroke="#B8B2D1" fontSize={12} />
                    <YAxis stroke="#B8B2D1" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B081D',
                        border: '1px solid rgba(34,211,238,0.28)',
                        borderRadius: '12px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="revenue" name="Received Income" fill="#22D3EE" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="expenses" name="Expenses" fill="#FB923C" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="profit" name="Net Profit" fill="#A855F7" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.12] bg-[#130C2E]/75 p-6 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(34,211,238,0.25)] lg:col-span-5">
            <h2 className="font-display text-base font-bold text-white">
              Expense Categories & Service Mix
            </h2>
            <p className="mt-0.5 text-xs text-[#B8B2D1]">
              Distribution of studio expenditures across operating categories
            </p>
            <div className="mt-4 h-48 w-full">
              {expenseBreakdown.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#B8B2D1]">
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
                        backgroundColor: '#0B081D',
                        border: '1px solid rgba(34,211,238,0.28)',
                        borderRadius: '12px',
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
                    <span className="truncate text-[#B8B2D1]">{entry.name}</span>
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
                  <span className="text-[#B8B2D1]">{s.name}</span>
                  <span className="font-mono text-white tabular-nums">{s.count} projects</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Recent Operational Feeds */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.12] bg-[#130C2E]/75 p-5 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(34,211,238,0.2)]">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-base font-bold text-white">Recent Orders</h3>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] transition-colors hover:text-white"
            >
              <span>Manage All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 divide-y divide-white/8">
            {orders.slice(0, 5).map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{o.projectName}</p>
                  <p className="text-xs text-[#B8B2D1]">
                    {o.orderNumber} · {o.clientName} · {o.status}
                  </p>
                </div>
                {canViewFinance && (
                  <span className="font-mono text-xs font-semibold text-[#22D3EE] tabular-nums shrink-0">
                    {formatMoney(o.agreedAmount, currency)}
                  </span>
                )}
              </div>
            ))}
            {orders.length === 0 && (
              <p className="py-6 text-center text-sm text-[#B8B2D1]">No orders yet.</p>
            )}
          </div>
        </div>

        {canViewOps && (
          <div className="rounded-2xl border border-white/[0.12] bg-[#130C2E]/75 p-5 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(168,85,247,0.25)]">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Upcoming & Requested Meetings
              </h3>
              <button
                type="button"
                onClick={() => onNavigateSection('bookings')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] transition-colors hover:text-white"
              >
                <span>Open Bookings</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 divide-y divide-white/8">
              {upcomingMeetings.slice(0, 5).map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{m.clientName}</p>
                    <p className="text-xs text-[#B8B2D1]">
                      {m.confirmedDate || m.requestedDate || 'Date TBD'}{' '}
                      {m.confirmedTime || m.requestedTime} · {m.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#F472B6] shrink-0">{m.status}</span>
                </div>
              ))}
              {upcomingMeetings.length === 0 && (
                <p className="py-6 text-center text-sm text-[#B8B2D1]">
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
