import {
  BarChart3,
  CalendarClock,
  ChefHat,
  LayoutDashboard,
  LockKeyhole,
  ListOrdered,
  Menu as MenuIcon,
  QrCode,
  Settings,
  UsersRound,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useEffect } from 'react';
import { LanguageSwitcher, Logo, LogoMark } from '@/components/domain';
import { IconButton } from '@/components/ui/Button';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT, type TKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { useRealtime } from '@/lib/realtime';
import { useMe } from '../auth/auth';
import { useStaffAlerts } from '../staff/alerts';
import { CallAlarm } from '../staff/CallAlarm';
import { ConnectionDot, LogoutButton, NotificationToggle } from '../staff/StaffChrome';
import { useAlertFeed } from './alertsStore';
import { useVault, type VaultState } from './vault';
import { api } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { PATHS } from '@/lib/paths';

const NAV: { to: string; icon: typeof BarChart3; label: TKey; end?: boolean; vault?: true }[] = [
  { to: PATHS.admin, icon: LayoutDashboard, label: 'admin.nav.dashboard', end: true },
  { to: PATHS.adminOrders, icon: ListOrdered, label: 'admin.nav.orders' },
  { to: PATHS.adminPreorders, icon: CalendarClock, label: 'admin.nav.preorders' },
  { to: PATHS.adminReports, icon: BarChart3, label: 'admin.nav.reports', vault: true },
  { to: PATHS.adminMenu, icon: UtensilsCrossed, label: 'admin.nav.menu' },
  { to: PATHS.adminTables, icon: QrCode, label: 'admin.nav.tables', vault: true },
  { to: PATHS.adminStaff, icon: UsersRound, label: 'admin.nav.staff', vault: true },
  { to: PATHS.adminSettings, icon: Settings, label: 'admin.nav.settings', vault: true },
];

/** Admin "control room" shell (section 7): sidebar on desktop, drawer on tablet/phone. */
export function AdminLayout() {
  const t = useT();
  const location = useLocation();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const { data: vault } = useVault();
  const lockVault = async () => {
    qc.setQueryData(['vault'], await api.post<VaultState>('/admin/vault/lock'));
  };
  const { data: restaurant } = useRestaurant();
  const notify = useStaffAlerts();
  const push = useAlertFeed((s) => s.push);
  const { connected } = useRealtime({
    onAlert: (a) => {
      push(a);
      if (a.kind !== 'NEW_ORDER') notify(a);
    },
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const nav = (
    <nav
      className="scrollbar-none -mx-1 flex min-h-0 flex-1 flex-col gap-[clamp(1px,calc(1.4vh-7px),12px)] overflow-y-auto px-1 pb-3"
      aria-label={t('admin.nav.label')}
    >
      {NAV.map(({ to, icon: Icon, label, end, vault: inVault }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-xl px-2.5 py-[clamp(4px,calc(3vh-16px),18px)] text-sm font-semibold transition-all',
              isActive
                ? 'bg-white text-brand-700 shadow-sm [&_.nav-ico]:bg-brand-600 [&_.nav-ico]:text-white'
                : 'text-white hover:bg-white/15',
            )
          }
        >
          <span className="nav-ico flex size-8 items-center justify-center rounded-lg bg-white/15 transition">
            <Icon className="size-4" />
          </span>
          <span className="min-w-0 flex-1">{t(label)}</span>
          {inVault && !vault?.open && (
            <LockKeyhole className="size-3.5 shrink-0 opacity-70" aria-label={t('vault.locked')} />
          )}
        </NavLink>
      ))}
      <a
        href={PATHS.kitchen}
        target="_blank"
        rel="noreferrer"
        className="mt-[clamp(6px,1.5vh,16px)] flex items-center gap-3 rounded-xl border border-white/30 px-2.5 py-[clamp(4px,calc(3vh-16px),18px)] text-sm font-semibold text-white hover:bg-white/15"
      >
        <span className="flex size-8 items-center justify-center rounded-lg bg-white/15">
          <ChefHat className="size-4" />
        </span>
        {t('admin.nav.kitchen')}
      </a>
    </nav>
  );

  const sidebarFooter = (
    <div className="shrink-0 border-t border-white/15 pt-4">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-white text-sm font-bold text-brand-700">
          {me?.name.slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{me?.name}</p>
          <ConnectionDot connected={connected} className="!text-white/90" />
        </div>
        <LogoutButton className="text-white hover:bg-white/15" />
      </div>
    </div>
  );

  return (
    <div data-staff className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-sidebar px-4 pt-[clamp(16px,3vh,28px)] pb-10 text-white lg:flex">
        <BrandMark name={restaurant?.name} />
        {vault?.open && (
          <button
            type="button"
            onClick={() => void lockVault()}
            className="mb-[clamp(10px,2vh,20px)] flex items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold text-white ring-1 ring-white/25 hover:bg-white/25"
          >
            <LockKeyhole className="size-4" aria-hidden /> {t('vault.lockNow')}
          </button>
        )}
        {nav}
        {sidebarFooter}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 box-content safe-top items-center gap-2 border-b border-line/60 glass px-3 lg:hidden">
        <IconButton label={t('admin.nav.label')} onClick={() => setMobileOpen(true)}>
          <MenuIcon className="size-5" />
        </IconButton>
        <Logo name={restaurant?.name} />
        <ConnectionDot connected={connected} className="ml-auto" />
        {vault?.open && (
          <IconButton label={t('vault.lockNow')} onClick={() => void lockVault()}>
            <LockKeyhole className="size-5" />
          </IconButton>
        )}
        <NotificationToggle />
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-sidebar p-4 pb-12 text-white animate-fade-in">
            <div className="mb-6 flex items-center gap-2">
              <Logo name={restaurant?.name} className="min-w-0 text-white" />
              <LanguageSwitcher tone="dark" className="ml-auto shrink-0" />
              <IconButton
                label={t('common.close')}
                className="text-white hover:bg-white/10"
                onClick={() => setMobileOpen(false)}
              >
                <X className="size-5" />
              </IconButton>
            </div>
            {nav}
            {sidebarFooter}
          </aside>
        </div>
      )}

      <CallAlarm />
      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function BrandMark({ name }: { name?: string }) {
  return (
    <div className="mb-[clamp(14px,3vh,28px)] flex items-center gap-2.5 px-1">
      <LogoMark className="size-10 shrink-0 rounded-[0.8rem] ring-2 ring-white/80" />
      <p className="min-w-0 flex-1 truncate font-display text-[16px] leading-tight font-bold tracking-tight">
        {name}
      </p>
      <LanguageSwitcher tone="dark" className="shrink-0" />
    </div>
  );
}
