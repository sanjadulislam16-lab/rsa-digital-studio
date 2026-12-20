import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Briefcase,
  CalendarClock,
  CreditCard,
  ExternalLink,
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
import { RsaBrandLogo } from '../public/RsaBrandMark';
import {
  Floating3DSphere,
  MagneticShimmerButton,
  PREMIUM_EASE,
} from '../public/Motion3DPrimitives';
import { ThemeToggleButton } from '../../lib/theme';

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
  const [activeSection, setActiveSection] = React.useState(() => {
    try {
      return window.sessionStorage.getItem('rsa_admin_active_section') || 'overview';
    } catch {
      return 'overview';
    }
  });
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
    try {
      window.sessionStorage.setItem('rsa_admin_active_section', id);
    } catch {
      // ignore storage restrictions
    }
    setSidebarOpen(false);
  }

  return (
    <div className="relative flex min-h-screen overflow-x-clip bg-gradient-to-br from-[#141414] via-[#1B1B1D] to-[#141414] text-[#F5F5F5]">
      {/* Ambient Retro Glow Orbs & Floating 3D Spheres */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-64 top-0 h-96 w-96 rounded-full bg-[#E84388]/18 blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-10 h-96 w-96 rounded-full bg-[#F5A623]/16 blur-[140px]"
      />
      <Floating3DSphere
        className="pointer-events-none fixed right-8 top-24 z-0 hidden h-12 w-12 opacity-60 xl:block"
        gradient="from-[#F472B6] via-[#E84388] to-[#7A1B45]"
        duration={8}
        amplitude={10}
      />
      <Floating3DSphere
        className="pointer-events-none fixed bottom-10 right-[18%] z-0 hidden h-10 w-10 opacity-50 xl:block"
        gradient="from-[#F16A4C] via-[#F5A623] to-[#8C4B0C]"
        delay={1.4}
        duration={7}
        amplitude={8}
      />

      {/* Desktop Sidebar */}
      <aside className="no-print relative z-20 hidden w-72 shrink-0 flex-col border-r border-[#A1A1AA]/18 bg-[#111112]/90 backdrop-blur-2xl lg:flex">
        <div className="border-b border-[#A1A1AA]/18 px-5 py-4">
          <RsaBrandLogo
            logoText="RSA"
            subtitle="ADMIN STUDIO"
            customLogoUrl={data.settings.logoImageUrl}
          />
        </div>

        <nav aria-label="Admin sections" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = currentNav?.id === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ x: 3 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                onClick={() => selectSection(item.id)}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active ? 'text-[#FFFFFF]' : 'text-[#A1A1AA] hover:bg-[#F5F5F5]/[0.06] hover:text-[#F5F5F5]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="adminSidebarActivePill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="rsa-nav-active absolute inset-0 rounded-xl"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" />
                <span className="relative z-10 truncate">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>

        <div className="border-t border-[#A1A1AA]/18 bg-[#F5F5F5]/[0.02] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84388] via-[#A1A1AA] to-[#F5A623] text-xs font-bold text-[#FFFFFF] shadow-md">
              {(data.user.name || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#FFFFFF]">{data.user.name}</p>
              <p className="truncate text-[11px] font-medium text-[#F472B6]">{data.user.role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.25, ease: PREMIUM_EASE }}
              className="relative z-10 flex w-72 flex-col border-r border-[#A1A1AA]/18 bg-[#111112]/95 backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#A1A1AA]/18 px-5 py-4">
                <RsaBrandLogo
                  logoText="RSA"
                  subtitle="ADMIN STUDIO"
                  customLogoUrl={data.settings.logoImageUrl}
                />
                <button
                  type="button"
                  aria-label="Close sidebar"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg border border-[#A1A1AA]/20 p-1.5 text-[#F5F5F5] hover:border-[#E84388]/60"
                >
                  <X className="h-4 w-4" />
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
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-all ${
                        active
                          ? 'rsa-nav-active text-[#FFFFFF]'
                          : 'text-[#A1A1AA] hover:bg-[#F5F5F5]/[0.06] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#A1A1AA]/18 bg-[#111112]/90 px-6 py-3.5 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-[#A1A1AA]/25 bg-[#F5F5F5]/[0.04] p-2 text-[#F5F5F5] hover:border-[#E84388]/60 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentNav?.id || 'overview'}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: PREMIUM_EASE }}
                >
                  <p className="truncate text-[11px] font-medium text-[#F472B6]">
                    RSA Digital Studio / {currentNav?.label}
                  </p>
                  <h1 className="truncate font-display text-lg font-bold text-[#FFFFFF]">
                    {currentNav?.label}
                  </h1>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggleButton />
            <MagneticShimmerButton
              type="button"
              onClick={onViewPublicSite}
              className="rsa-cta-gradient inline-flex items-center px-4 py-2 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0"
            >
              <span>View Public Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </MagneticShimmerButton>
            <button
              type="button"
              onClick={onSignOut}
              className="rsa-btn-3d-glass inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#D4D4D8] hover:border-[#F5A623]/60 hover:text-[#FFFFFF] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentNav?.id || 'overview'}
              initial={{ opacity: 0, y: 12, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.995 }}
              transition={{ duration: 0.24, ease: PREMIUM_EASE }}
            >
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
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
