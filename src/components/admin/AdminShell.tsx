import React from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  CalendarClock,
  CreditCard,
  FileSpreadsheet,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  Receipt,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import type {
  AuditLogRecord,
  AuthUser,
  ClientInquiry,
  ClientRecord,
  DistributionShare,
  EmployeeVisitLogRecord,
  ExpenseRecord,
  IncomeTransaction,
  MediaAssetRecord,
  MeetingRecord,
  OrderRecord,
  PortfolioProject,
  ProjectDistributionConfig,
  ServiceItem,
  TaskRecord,
  TeamEarningRecord,
  TeamMember,
  TeamPayoutRecord,
  Testimonial,
  UserRole,
  VisitorLogRecord,
  WebsiteSettings,
} from '../../types/studio';
import type { CompanyFinancialSummary } from '../../lib/finance';
import { OverviewModule } from './OverviewModule';
import { ClientsModule, OrdersModule, TeamManagementModule } from './OperationsModules';
import {
  ExpenseModule,
  FinancialOverviewModule,
  IncomeModule,
  RevenueDistributionModule,
} from './FinanceDistributionModules';
import {
  AuditLogsModule,
  BookingsModule,
  CmsModule,
  PortfolioAdminModule,
  ReportsModule,
  SettingsModule,
  UsersPermissionsModule,
} from './CmsReportsAdminModules';
import { VisitorsTrackingModule } from './VisitorsTrackingModule';

export interface AdminBootstrapPayload {
  user: AuthUser;
  settings: WebsiteSettings;
  teamMembers: TeamMember[];
  services: ServiceItem[];
  orders: OrderRecord[];
  tasks: TaskRecord[];
  clients: ClientRecord[];
  inquiries: ClientInquiry[];
  meetings: MeetingRecord[];
  portfolio: PortfolioProject[];
  testimonials: Testimonial[];
  incomeTransactions: IncomeTransaction[];
  expenses: ExpenseRecord[];
  defaultDistribution: DistributionShare[];
  projectDistributions: ProjectDistributionConfig[];
  teamEarnings: TeamEarningRecord[];
  teamPayouts: TeamPayoutRecord[];
  financialSummary: CompanyFinancialSummary | null;
  users: AuthUser[];
  auditLogs: AuditLogRecord[];
  visitorLogs?: VisitorLogRecord[];
  employeeVisitLogs?: EmployeeVisitLogRecord[];
  mediaAssets?: MediaAssetRecord[];
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Dashboard Overview',
    icon: LayoutDashboard,
    roles: ['Super Admin', 'Admin / Manager', 'Finance Manager', 'Team Member'],
  },
  {
    id: 'orders',
    label: 'Orders & Projects',
    icon: FolderKanban,
    roles: ['Super Admin', 'Admin / Manager', 'Finance Manager', 'Team Member'],
  },
  {
    id: 'clients',
    label: 'Client Management',
    icon: Users,
    roles: ['Super Admin', 'Admin / Manager', 'Finance Manager'],
  },
  {
    id: 'income',
    label: 'Income Management',
    icon: CreditCard,
    roles: ['Super Admin', 'Finance Manager'],
  },
  {
    id: 'expenses',
    label: 'Expense Management',
    icon: Receipt,
    roles: ['Super Admin', 'Finance Manager'],
  },
  {
    id: 'financial-overview',
    label: 'Financial Overview',
    icon: BarChart3,
    roles: ['Super Admin', 'Finance Manager'],
  },
  {
    id: 'team',
    label: 'Team Management',
    icon: UsersRound,
    roles: ['Super Admin', 'Admin / Manager', 'Team Member'],
  },
  {
    id: 'revenue-distribution',
    label: 'Revenue Distribution',
    icon: PieChart,
    roles: ['Super Admin', 'Finance Manager', 'Team Member'],
  },
  {
    id: 'bookings',
    label: 'Booking Management',
    icon: CalendarClock,
    roles: ['Super Admin', 'Admin / Manager'],
  },
  {
    id: 'visitors',
    label: 'Visitors & Employee Visits',
    icon: UserCheck,
    roles: ['Super Admin', 'Admin / Manager', 'Finance Manager', 'Team Member'],
  },
  {
    id: 'portfolio',
    label: 'Portfolio Management',
    icon: Briefcase,
    roles: ['Super Admin', 'Admin / Manager'],
  },
  {
    id: 'cms',
    label: 'Website Content Management',
    icon: Globe,
    roles: ['Super Admin', 'Admin / Manager'],
  },
  {
    id: 'reports',
    label: 'Reports & Analytics',
    icon: FileSpreadsheet,
    roles: ['Super Admin', 'Finance Manager'],
  },
  {
    id: 'users',
    label: 'User Permissions',
    icon: ShieldCheck,
    roles: ['Super Admin'],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    roles: ['Super Admin', 'Admin / Manager'],
  },
  {
    id: 'logs',
    label: 'Activity Logs',
    icon: Activity,
    roles: ['Super Admin'],
  },
];

export function AdminShell({
  data,
  apiFetch,
  onReload,
  onSignOut,
  onViewPublicSite,
}: {
  data: AdminBootstrapPayload;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
  onSignOut: () => void;
  onViewPublicSite: () => void;
}) {
  const [activeSection, setActiveSection] = React.useState('overview');
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const allowedNav = React.useMemo(
    () => ADMIN_NAV_ITEMS.filter((item) => item.roles.includes(data.user.role)),
    [data.user.role]
  );

  const currentNav = allowedNav.find((n) => n.id === activeSection) || allowedNav[0];
  const currency = data.settings.currencySymbol || '৳';

  React.useEffect(() => {
    void apiFetch('/api/admin/employee-visits/ping', {
      method: 'POST',
      body: JSON.stringify({ visitedSection: currentNav?.id || 'overview' }),
    }).catch(() => {});
  }, [currentNav?.id, apiFetch]);

  function selectSection(id: string) {
    setActiveSection(id);
    setSidebarOpen(false);
  }

  return (
    <div className="flex min-h-screen bg-[#0E071B] text-white">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-68 shrink-0 flex-col border-r border-white/10 bg-[#130926] lg:flex">
        <div className="border-b border-white/10 px-5 py-4">
          <p className="font-display text-base font-bold text-white">
            {data.settings.brandName}
          </p>
          <p className="text-xs text-[#BEB4D6]">Business & Finance Console</p>
        </div>
        <nav aria-label="Admin sections" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = currentNav?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#A855F7] text-white'
                    : 'text-[#BEB4D6] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-4">
          <p className="truncate text-xs font-medium text-white">{data.user.name}</p>
          <p className="truncate text-[11px] text-[#A855F7]">{data.user.role}</p>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col border-r border-white/10 bg-[#130926]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <span className="font-display text-base font-bold text-white">Studio Admin</span>
              <button type="button" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}>
                <X className="h-5 w-5 text-white" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                const active = currentNav?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium ${
                      active ? 'bg-[#A855F7] text-white' : 'text-[#BEB4D6]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/10 bg-[#0E071B]/90 px-6 py-3.5 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-white/10 p-2 text-white lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[11px] text-[#BEB4D6]">
                RSA Digital Studio / {currentNav?.label}
              </p>
              <h1 className="font-display text-lg font-semibold text-white">
                {currentNav?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onViewPublicSite}
              className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white hover:border-[#A855F7] whitespace-nowrap shrink-0"
            >
              View Public Site
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#190D30] px-3.5 py-2 text-xs font-medium text-[#BEB4D6] hover:text-white whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">
          {currentNav?.id === 'overview' && (
            <OverviewModule
              user={data.user}
              currency={currency}
              orders={data.orders}
              incomeTransactions={data.incomeTransactions}
              expenses={data.expenses}
              meetings={data.meetings}
              inquiries={data.inquiries}
              teamEarnings={data.teamEarnings}
              financialSummary={data.financialSummary}
              onNavigateSection={selectSection}
            />
          )}

          {currentNav?.id === 'orders' && (
            <OrdersModule
              user={data.user}
              currency={currency}
              orders={data.orders}
              clients={data.clients}
              teamMembers={data.teamMembers}
              tasks={data.tasks}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'clients' && (
            <ClientsModule
              currency={currency}
              clients={data.clients}
              orders={data.orders}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'income' && (
            <IncomeModule
              currency={currency}
              orders={data.orders}
              incomeTransactions={data.incomeTransactions}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'expenses' && (
            <ExpenseModule
              currency={currency}
              orders={data.orders}
              expenses={data.expenses}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'financial-overview' && (
            <FinancialOverviewModule
              currency={currency}
              orders={data.orders}
              incomeTransactions={data.incomeTransactions}
              expenses={data.expenses}
            />
          )}

          {currentNav?.id === 'team' && (
            <TeamManagementModule
              user={data.user}
              teamMembers={data.teamMembers}
              tasks={data.tasks}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'revenue-distribution' && (
            <RevenueDistributionModule
              user={data.user}
              currency={currency}
              teamMembers={data.teamMembers}
              orders={data.orders}
              defaultDistribution={data.defaultDistribution}
              projectDistributions={data.projectDistributions}
              teamEarnings={data.teamEarnings}
              teamPayouts={data.teamPayouts}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'bookings' && (
            <BookingsModule
              currency={currency}
              inquiries={data.inquiries}
              meetings={data.meetings}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'visitors' && (
            <VisitorsTrackingModule
              user={data.user}
              teamMembers={data.teamMembers}
              employeeVisitLogs={data.employeeVisitLogs || []}
              visitorLogs={data.visitorLogs || []}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'portfolio' && (
            <PortfolioAdminModule
              portfolio={data.portfolio}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'cms' && (
            <CmsModule
              settings={data.settings}
              services={data.services}
              testimonials={data.testimonials}
              mediaAssets={data.mediaAssets || []}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'reports' && (
            <ReportsModule
              currency={currency}
              orders={data.orders}
              clients={data.clients}
              incomeTransactions={data.incomeTransactions}
              expenses={data.expenses}
              teamEarnings={data.teamEarnings}
            />
          )}

          {currentNav?.id === 'users' && (
            <UsersPermissionsModule
              users={data.users}
              teamMembers={data.teamMembers}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'settings' && (
            <SettingsModule
              settings={data.settings}
              isSuperAdmin={data.user.role === 'Super Admin'}
              apiFetch={apiFetch}
              onReload={onReload}
            />
          )}

          {currentNav?.id === 'logs' && <AuditLogsModule auditLogs={data.auditLogs} />}
        </main>
      </div>
    </div>
  );
}
