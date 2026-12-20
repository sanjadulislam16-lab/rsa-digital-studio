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
import { motion } from 'motion/react';
import { Tilt3DCard } from '../public/Motion3DPrimitives';
import {
  AdminCountUp,
  AdminMoneyCountUp,
  AdminMotionPanel,
  AdminStaggerGrid,
  AdminStaggerItem,
} from './AdminMotionPrimitives';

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

const CHART_COLORS = ['#E84388', '#F5A623', '#A1A1AA', '#71717A', '#F472B6', '#F16A4C'];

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
    'rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 p-5 backdrop-blur-xl shadow-[0_18px_45px_-22px_rgba(232,67,136,0.22)] transition-colors hover:border-[#E84388]/45';

  return (
    <div className="space-y-8">
      {/* 3D Interactive KPI Grid with rapid 0 -> target count-up */}
      <AdminStaggerGrid className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <AdminStaggerItem>
          <Tilt3DCard maxTilt={6} glareColor="rgba(232,67,136,0.22)" className={kpiCardClass}>
            <p className="text-xs font-medium text-[#A1A1AA]">Total Orders</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#FFFFFF]">
              <AdminCountUp value={orders.length} />
            </p>
          </Tilt3DCard>
        </AdminStaggerItem>
        <AdminStaggerItem>
          <Tilt3DCard maxTilt={6} glareColor="rgba(245,166,35,0.22)" className={kpiCardClass}>
            <p className="text-xs font-medium text-[#A1A1AA]">Active Projects</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#F16A4C]">
              <AdminCountUp value={activeProjects} />
            </p>
          </Tilt3DCard>
        </AdminStaggerItem>
        <AdminStaggerItem>
          <Tilt3DCard maxTilt={6} glareColor="rgba(232,67,136,0.24)" className={kpiCardClass}>
            <p className="text-xs font-medium text-[#A1A1AA]">Completed Projects</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#F472B6]">
              <AdminCountUp value={completedProjects} />
            </p>
          </Tilt3DCard>
        </AdminStaggerItem>
        <AdminStaggerItem>
          <Tilt3DCard maxTilt={6} glareColor="rgba(245,166,35,0.20)" className={kpiCardClass}>
            <p className="text-xs font-medium text-[#A1A1AA]">Pending Orders</p>
            <p className="mt-2 font-display text-2xl font-bold text-amber-400">
              <AdminCountUp value={pendingOrders} />
            </p>
          </Tilt3DCard>
        </AdminStaggerItem>

        {canViewFinance && financialSummary && (
          <>
            <AdminStaggerItem>
              <Tilt3DCard maxTilt={6} glareColor="rgba(232,67,136,0.24)" className={kpiCardClass}>
                <p className="text-xs font-medium text-[#A1A1AA]">Total Received Income</p>
                <p className="mt-2 font-mono text-xl font-bold text-[#F472B6]">
                  <AdminMoneyCountUp amount={financialSummary.totalReceivedRevenue} currency={currency} />
                </p>
              </Tilt3DCard>
            </AdminStaggerItem>
            <AdminStaggerItem>
              <Tilt3DCard maxTilt={6} glareColor="rgba(245,166,35,0.22)" className={kpiCardClass}>
                <p className="text-xs font-medium text-[#A1A1AA]">Total Expenses</p>
                <p className="mt-2 font-mono text-xl font-bold text-[#F5F5F5]">
                  <AdminMoneyCountUp amount={financialSummary.totalBusinessExpenses} currency={currency} />
                </p>
              </Tilt3DCard>
            </AdminStaggerItem>
            <AdminStaggerItem>
              <Tilt3DCard maxTilt={6} glareColor="rgba(166,162,144,0.20)" className={kpiCardClass}>
                <p className="text-xs font-medium text-[#A1A1AA]">Marketing Expenses</p>
                <p className="mt-2 font-mono text-xl font-bold text-[#F5F5F5]">
                  <AdminMoneyCountUp amount={financialSummary.totalMarketingExpenses} currency={currency} />
                </p>
              </Tilt3DCard>
            </AdminStaggerItem>
            <AdminStaggerItem>
              <Tilt3DCard maxTilt={6} glareColor="rgba(232,67,136,0.24)" className={kpiCardClass}>
                <p className="text-xs font-medium text-[#A1A1AA]">Net Business Profit</p>
                <p
                  className={`mt-2 font-mono text-xl font-bold ${
                    financialSummary.netBusinessProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  <AdminMoneyCountUp amount={financialSummary.netBusinessProfit} currency={currency} />
                </p>
              </Tilt3DCard>
            </AdminStaggerItem>
            <AdminStaggerItem>
              <Tilt3DCard maxTilt={6} glareColor="rgba(245,166,35,0.22)" className={kpiCardClass}>
                <p className="text-xs font-medium text-[#A1A1AA]">Outstanding Payments</p>
                <p className="mt-2 font-mono text-xl font-bold text-amber-400">
                  <AdminMoneyCountUp amount={financialSummary.outstandingPayments} currency={currency} />
                </p>
              </Tilt3DCard>
            </AdminStaggerItem>
          </>
        )}

        {canViewOps && (
          <>
            <AdminStaggerItem>
              <Tilt3DCard maxTilt={6} glareColor="rgba(232,67,136,0.22)" className={kpiCardClass}>
                <p className="text-xs font-medium text-[#A1A1AA]">Upcoming Meetings</p>
                <p className="mt-2 font-display text-2xl font-bold text-[#FFFFFF]">
                  <AdminCountUp value={upcomingMeetings.length} />
                </p>
              </Tilt3DCard>
            </AdminStaggerItem>
            <AdminStaggerItem>
              <Tilt3DCard maxTilt={6} glareColor="rgba(245,166,35,0.22)" className={kpiCardClass}>
                <p className="text-xs font-medium text-[#A1A1AA]">New Client Inquiries</p>
                <p className="mt-2 font-display text-2xl font-bold text-[#F16A4C]">
                  <AdminCountUp value={newInquiries} />
                </p>
              </Tilt3DCard>
            </AdminStaggerItem>
          </>
        )}

        {user.role === 'Team Member' && (
          <AdminStaggerItem>
            <Tilt3DCard maxTilt={6} glareColor="rgba(232,67,136,0.24)" className={kpiCardClass}>
              <p className="text-xs font-medium text-[#A1A1AA]">My Net-Profit Share</p>
              <p className="mt-2 font-mono text-xl font-bold text-emerald-400">
                <AdminMoneyCountUp amount={myEarningsTotal} currency={currency} />
              </p>
            </Tilt3DCard>
          </AdminStaggerItem>
        )}
      </AdminStaggerGrid>

      {/* Charts */}
      {canViewFinance && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <AdminMotionPanel delay={0.08} className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 p-6 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(0,0,0,0.45)] lg:col-span-7">
            <h2 className="font-display text-base font-bold text-[#FFFFFF]">
              Monthly Revenue, Expenses & Net Profit
            </h2>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              Calculated strictly from paid income transactions and recorded expenses
            </p>
            <div className="mt-5 h-72 w-full">
              {monthlySeries.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#A1A1AA]">
                  No financial activity recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(166,162,144,0.14)" />
                    <XAxis dataKey="month" stroke="#A1A1AA" fontSize={12} />
                    <YAxis stroke="#A1A1AA" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#141414',
                        border: '1px solid rgba(232,67,136,0.35)',
                        borderRadius: '12px',
                        color: '#F5F5F5',
                      }}
                    />
                    <Bar dataKey="revenue" name="Received Income" fill="#E84388" radius={[6, 6, 0, 0]} isAnimationActive animationDuration={600} />
                    <Bar dataKey="expenses" name="Expenses" fill="#F5A623" radius={[6, 6, 0, 0]} isAnimationActive animationDuration={650} />
                    <Bar dataKey="profit" name="Net Profit" fill="#A1A1AA" radius={[6, 6, 0, 0]} isAnimationActive animationDuration={700} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </AdminMotionPanel>

          <AdminMotionPanel delay={0.14} className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 p-6 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(0,0,0,0.45)] lg:col-span-5">
            <h2 className="font-display text-base font-bold text-[#FFFFFF]">
              Expense Categories & Service Mix
            </h2>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              Distribution of studio expenditures across operating categories
            </p>
            <div className="mt-4 h-48 w-full">
              {expenseBreakdown.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#A1A1AA]">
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
                      isAnimationActive
                      animationDuration={650}
                    >
                      {expenseBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#141414',
                        border: '1px solid rgba(232,67,136,0.35)',
                        borderRadius: '12px',
                        color: '#F5F5F5',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="mt-2 space-y-1.5 border-t border-[#A1A1AA]/18 pt-3">
              {expenseBreakdown.map((entry, idx) => (
                <div key={entry.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    <span className="truncate text-[#A1A1AA]">{entry.name}</span>
                  </div>
                  <span className="font-mono text-[#F5F5F5] tabular-nums shrink-0">
                    {formatMoney(entry.value, currency)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1.5 border-t border-[#A1A1AA]/18 pt-3">
              {serviceBreakdown.map((s) => (
                <div key={s.name} className="flex items-center justify-between text-xs">
                  <span className="text-[#A1A1AA]">{s.name}</span>
                  <span className="font-mono text-[#F5F5F5] tabular-nums">{s.count} projects</span>
                </div>
              ))}
            </div>
          </AdminMotionPanel>
        </div>
      )}

      {/* Recent Operational Feeds */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AdminMotionPanel delay={0.18} className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 p-5 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between border-b border-[#A1A1AA]/18 pb-3">
            <h3 className="font-display text-base font-bold text-[#FFFFFF]">Recent Orders</h3>
            <motion.button
              type="button"
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigateSection('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F472B6] transition-colors hover:text-[#FFFFFF]"
            >
              <span>Manage All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
          <div className="mt-3 divide-y divide-[#A1A1AA]/12">
            {orders.slice(0, 5).map((o, idx) => (
              <motion.div
                key={o.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.22 + idx * 0.04, duration: 0.28 }}
                whileHover={{ x: 4 }}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#FFFFFF]">{o.projectName}</p>
                  <p className="text-xs text-[#A1A1AA]">
                    {o.orderNumber} · {o.clientName} · {o.status}
                  </p>
                </div>
                {canViewFinance && (
                  <span className="font-mono text-xs font-semibold text-[#F472B6] tabular-nums shrink-0">
                    {formatMoney(o.agreedAmount, currency)}
                  </span>
                )}
              </motion.div>
            ))}
            {orders.length === 0 && (
              <p className="py-6 text-center text-sm text-[#A1A1AA]">No orders yet.</p>
            )}
          </div>
        </AdminMotionPanel>

        {canViewOps && (
          <AdminMotionPanel delay={0.22} className="rounded-2xl border border-[#A1A1AA]/20 bg-[#1B1B1D]/85 p-5 backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(0,0,0,0.4)]">
            <div className="flex items-center justify-between border-b border-[#A1A1AA]/18 pb-3">
              <h3 className="font-display text-base font-bold text-[#FFFFFF]">
                Upcoming & Requested Meetings
              </h3>
              <motion.button
                type="button"
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => onNavigateSection('bookings')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#F472B6] transition-colors hover:text-[#FFFFFF]"
              >
                <span>Open Bookings</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </motion.button>
            </div>
            <div className="mt-3 divide-y divide-[#A1A1AA]/12">
              {upcomingMeetings.slice(0, 5).map((m, idx) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.24 + idx * 0.04, duration: 0.28 }}
                  whileHover={{ x: 4 }}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#FFFFFF]">{m.clientName}</p>
                    <p className="text-xs text-[#A1A1AA]">
                      {m.confirmedDate || m.requestedDate || 'Date TBD'}{' '}
                      {m.confirmedTime || m.requestedTime} · {m.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#F16A4C] shrink-0">{m.status}</span>
                </motion.div>
              ))}
              {upcomingMeetings.length === 0 && (
                <p className="py-6 text-center text-sm text-[#A1A1AA]">
                  No pending or upcoming meetings.
                </p>
              )}
            </div>
          </AdminMotionPanel>
        )}
      </div>
    </div>
  );
}
