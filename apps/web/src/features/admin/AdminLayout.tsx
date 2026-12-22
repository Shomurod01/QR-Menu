import {
  BarChart3,
  CalendarClock,
  ChefHat,
  LayoutDashboard,
  KeyRound,
  LockKeyhole,
  LockKeyholeOpen,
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
import { Button, IconButton } from '@/components/ui/Button';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT, type TKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { useRealtime } from '@/lib/realtime';
import { useMe } from '../auth/auth';
import { useStaffAlerts } from '../staff/alerts';
import { CallAlarm } from '../staff/CallAlarm';
import { ConnectionDot, LogoutButton, NotificationToggle } from '../staff/StaffChrome';
import { useAlertFeed } from './alertsStore';
import { PinDialog } from './PinDialog';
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
  const [myPin, setMyPin] = useState(false);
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
    <nav className="flex flex-col gap-0.5" aria-label={t('admin.nav.label')}>
      {NAV.map(({ to, icon: Icon, label, end, vault: inVault }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-2xl px-2.5 py-2 text-sm font-semibold transition-all',
              isActive
                ? 'bg-white text-brand-700 shadow-sm [&_.nav-ico]:bg-brand-600 [&_.nav-ico]:text-white'
                : 'text-white hover:bg-white/15',
            )
          }
        >
          <span className="nav-ico flex size-8 items-center justify-center rounded-xl bg-white/15 transition">
            <Icon className="size-[17px]" />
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
        className="mt-3 flex items-center gap-3 rounded-2xl border border-white/30 px-2.5 py-2 text-sm font-semibold text-white hover:bg-white/15"
      >
        <span className="flex size-8 items-center justify-center rounded-xl bg-white/15">
          <ChefHat className="size-[17px]" />
        </span>
        {t('admin.nav.kitchen')}
      </a>
    </nav>
  );

  const sidebarFooter = (
    <div className="mt-auto space-y-3 border-t border-white/10 pt-4">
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
      <button
        type="button"
        onClick={() => setMyPin(true)}
        className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-white/90 hover:bg-white/10"
      >
        <KeyRound className="size-4" aria-hidden /> {t('admin.pin.mine')}
      </button>
      {vault?.open && (
        <button
          type="button"
          onClick={() => void lockVault()}
          className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-white/90 hover:bg-white/10"
        >
          <LockKeyhole className="size-4" aria-hidden /> {t('vault.lockNow')}
        </button>
      )}
      <LanguageSwitcher tone="dark" />
    </div>
  );

  return (
    <div data-staff className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-sidebar p-4 pb-11 text-white lg:flex">
        <BrandMark name={restaurant?.name} />
        {nav}
        {sidebarFooter}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 box-content safe-top items-center gap-2 border-b border-line/60 glass px-3 lg:hidden">
        <IconButton label={t('admin.nav.label')} onClick={() => setMobileOpen(true)}>
          <MenuIcon className="size-5" />
        </IconButton>
        <Logo name={restaurant?.name} />
        <ConnectionDot connected={connected} className="ml-auto" />
        <NotificationToggle />
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-sidebar p-4 pb-11 text-white animate-fade-in">
            <div className="mb-6 flex items-center justify-between">
              <Logo name={restaurant?.name} className="text-white" />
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
      {myPin && me && <PinDialog person={me} onClose={() => setMyPin(false)} />}
      {vault?.open && (
        // While the protected sections are open, say so on every page, with the lock at hand.
        <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top)+1px)] z-20 border-b border-amber-200 bg-amber-50/95 backdrop-blur lg:top-0">
          <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-2 sm:px-6 lg:px-8">
            <LockKeyholeOpen className="size-5 shrink-0 text-amber-700" aria-hidden />
            <p className="min-w-0 flex-1 text-sm font-semibold text-amber-900">
              {t('vault.openBar')}
            </p>
            <Button
              size="sm"
              variant="primary"
              icon={<LockKeyhole className="size-4" />}
              onClick={() => void lockVault()}
            >
              {t('vault.lockNow')}
            </Button>
          </div>
        </div>
      )}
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
    <div className="mb-7 flex items-center gap-3 px-1">
      <LogoMark className="size-11 rounded-[0.9rem] ring-2 ring-white/80" />
      <div className="min-w-0">
        <p className="truncate font-display text-[17px] leading-tight font-bold tracking-tight">
          {name}
        </p>
      </div>
    </div>
  );
}
