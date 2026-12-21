import { ClipboardList, LayoutGrid, PlayCircle, StopCircle } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { LanguageSwitcher } from '@/components/domain';
import { useT } from '@/i18n';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useRealtime } from '@/lib/realtime';
import { turnOnSound } from '@/lib/sound';
import type { MeDto } from '@qr-menu/shared';
import { useMe } from '../auth/auth';
import { useStaffAlerts } from '../staff/alerts';
import { CallAlarm } from '../staff/CallAlarm';
import { useActiveOrders } from '../staff/api';
import { ConnectionDot, LogoutButton, NotificationToggle } from '../staff/StaffChrome';
import { formatTime } from '@/lib/dates';
import { PATHS } from '@/lib/paths';

/** Waiter phone app shell (section 6): shift control, live connection, bottom navigation. */
export function WaiterLayout() {
  const t = useT();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const onAlert = useStaffAlerts();
  const { connected } = useRealtime({ onAlert });
  const { data: orders } = useActiveOrders();
  const pending = orders?.filter((o) => o.status === 'NEW' || o.status === 'READY').length ?? 0;

  const toggleShift = async () => {
    // Starting the shift turns call alerts on. Must run inside the tap, before any request.
    if (!me?.shift) void turnOnSound();
    const updated = await api.post<MeDto>(me?.shift ? '/auth/shift/end' : '/auth/shift/start');
    qc.setQueryData(['me'], updated);
  };

  if (me && me.role === 'WAITER' && !me.shift) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
        <p className="text-5xl">👋</p>
        <h1 className="mt-4 text-2xl font-extrabold">{t('waiter.hello', { name: me.name })}</h1>
        <p className="mt-2 text-muted">{t('waiter.startShiftHint')}</p>
        <Button
          className="mt-8"
          size="xl"
          variant="brand"
          icon={<PlayCircle className="size-5" />}
          onClick={toggleShift}
        >
          {t('waiter.startShift')}
        </Button>
        <div className="mt-6 flex items-center gap-2">
          <LanguageSwitcher />
          <LogoutButton />
        </div>
      </div>
    );
  }

  return (
    <div data-staff className="mx-auto min-h-dvh max-w-2xl pb-28">
      <CallAlarm />
      <header className="sticky top-0 z-30 flex h-16 box-content safe-top items-center gap-2 border-b border-line/60 px-4 glass">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-grad font-display text-lg font-extrabold text-white shadow-glow">
          {me?.name?.[0] ?? '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[17px] leading-tight font-bold tracking-tight">
            {me?.name}
          </p>
          <div className="flex min-w-0 items-center gap-2 whitespace-nowrap">
            <ConnectionDot connected={connected} />
            {me?.shift && (
              <span className="truncate text-xs text-muted">
                · {t('waiter.onShiftSince', { time: formatTime(new Date(me.shift.startedAt)) })}
              </span>
            )}
          </div>
        </div>
        <NotificationToggle />
        {me?.role === 'WAITER' && (
          <Button
            size="sm"
            variant="ghost"
            icon={<StopCircle className="size-4" />}
            onClick={toggleShift}
            className="text-muted"
          >
            {t('waiter.endShift')}
          </Button>
        )}
        <LogoutButton />
      </header>

      <Outlet />

      <nav className="fixed inset-x-0 bottom-0 z-40 px-4 safe-bottom">
        <div className="mx-auto grid max-w-xs grid-cols-2 gap-1 rounded-[1.6rem] border border-line/70 p-1.5 shadow-float glass">
          {[
            { to: PATHS.waiter, end: true, icon: LayoutGrid, label: t('waiter.nav.tables') },
            {
              to: PATHS.waiterOrders,
              end: false,
              icon: ClipboardList,
              label: t('waiter.nav.orders'),
              badge: pending,
            },
          ].map(({ to, end, icon: Icon, label, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-bold transition-all',
                  isActive ? 'bg-brand-600 text-white shadow-lg' : 'text-muted hover:text-ink',
                )
              }
            >
              <Icon className="size-5" />
              {label}
              {!!badge && (
                <span className="absolute top-0.5 left-1/2 ml-2 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-brand-grad px-1 text-[10px] font-extrabold text-white ring-2 ring-surface tabular">
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
