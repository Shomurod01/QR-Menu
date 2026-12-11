import {
  BellRing,
  CheckCircle2,
  MapPin,
  ReceiptText,
  UtensilsCrossed,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useOutletContext } from 'react-router';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/domain';
import { Button } from '@/components/ui/Button';
import { EmptyState, PageLoader } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useErrorMessage } from '@/lib/errors';
import { useRealtime } from '@/lib/realtime';
import { guestApi, useGuestSession } from './api';
import { useGuestStore } from './store';

export interface GuestOutletContext {
  openService: () => void;
}

export const useGuestOutlet = () => useOutletContext<GuestOutletContext>();

/** Shell for a guest seated at a table: header with table info, content, bottom navigation. */
export function GuestLayout() {
  const t = useT();
  const token = useGuestStore((s) => s.sessionToken);
  const { data: restaurant } = useRestaurant();
  const { data: session, isLoading, isError } = useGuestSession();
  const [serviceOpen, setServiceOpen] = useState(false);
  const { connected } = useRealtime({ sessionToken: token, enabled: !!token });

  // Let the guest know when an order moves forward, even if they are browsing the menu.
  const lastStatuses = useRef(new Map<string, string>());
  useEffect(() => {
    if (!session) return;
    for (const o of session.orders) {
      const prev = lastStatuses.current.get(o.id);
      if (prev && prev !== o.status && (o.status === 'READY' || o.status === 'ACCEPTED')) {
        toast(
          t(o.status === 'READY' ? 'guest.orders.toastReady' : 'guest.orders.toastAccepted', {
            n: o.number,
          }),
        );
      }
      lastStatuses.current.set(o.id, o.status);
    }
  }, [session, t]);

  if (!token || (isError && !session)) return <SessionEnded />;
  if (isLoading || !session) return <PageLoader />;

  const activeOrders = session.orders.filter((o) =>
    ['NEW', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.status),
  ).length;

  return (
    <div className="mx-auto min-h-dvh max-w-xl bg-paper pb-24">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line/60 bg-paper/95 px-4 backdrop-blur">
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight font-semibold">
            {restaurant?.name}
          </p>
          <p className="flex items-center gap-1 text-xs font-semibold text-muted">
            <MapPin className="size-3" aria-hidden />
            {t('guest.header.table', { n: session.table.number })} · {session.table.zone}
            <span className="ml-1" title={connected ? t('common.online') : t('common.offline')}>
              {connected ? (
                <Wifi className="size-3 text-ok" />
              ) : (
                <WifiOff className="size-3 text-late" />
              )}
            </span>
          </p>
        </div>
        <LanguageSwitcher />
      </header>

      <Outlet context={{ openService: () => setServiceOpen(true) } satisfies GuestOutletContext} />

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-white/95 backdrop-blur safe-bottom"
        aria-label={t('guest.nav.label')}
      >
        <div className="mx-auto grid max-w-xl grid-cols-3 px-2 pt-1.5">
          <TabLink
            to="/menu"
            icon={<UtensilsCrossed className="size-5" />}
            label={t('guest.nav.menu')}
          />
          <TabLink
            to="/orders"
            icon={<ReceiptText className="size-5" />}
            label={t('guest.nav.orders')}
            badge={activeOrders || undefined}
          />
          <button
            type="button"
            onClick={() => setServiceOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold text-muted"
          >
            <BellRing className="size-5" />
            {t('guest.nav.service')}
          </button>
        </div>
      </nav>

      <ServiceSheet
        open={serviceOpen}
        onClose={() => setServiceOpen(false)}
        billRequested={session.status === 'BILL_REQUESTED'}
        openCalls={session.calls.map((c) => c.type)}
      />
    </div>
  );
}

function TabLink({
  to,
  icon,
  label,
  badge,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition-colors',
          isActive ? 'text-brand-700' : 'text-muted',
        )
      }
    >
      {icon}
      {label}
      {badge !== undefined && (
        <span className="absolute top-0.5 left-1/2 ml-2 flex size-4.5 items-center justify-center rounded-full bg-brand-600 text-[10px] text-white tabular">
          {badge}
        </span>
      )}
    </NavLink>
  );
}

/** "Call waiter" and "Request bill" (section 5.3). */
function ServiceSheet({
  open,
  onClose,
  billRequested,
  openCalls,
}: {
  open: boolean;
  onClose: () => void;
  billRequested: boolean;
  openCalls: ('WAITER' | 'BILL')[];
}) {
  const t = useT();
  const errorMessage = useErrorMessage();
  const token = useGuestStore((s) => s.sessionToken)!;
  const [busy, setBusy] = useState<'WAITER' | 'BILL' | null>(null);

  const call = async (type: 'WAITER' | 'BILL') => {
    setBusy(type);
    try {
      await guestApi.call(token, type);
      toast.success(
        type === 'WAITER' ? t('guest.service.waiterCalled') : t('guest.service.billRequested'),
      );
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const options = [
    {
      type: 'WAITER' as const,
      emoji: '🙋',
      title: t('guest.service.callWaiter'),
      text: t('guest.service.callWaiterHint'),
      pending: openCalls.includes('WAITER'),
    },
    {
      type: 'BILL' as const,
      emoji: '🧾',
      title: t('guest.service.requestBill'),
      text: t('guest.service.requestBillHint'),
      pending: billRequested || openCalls.includes('BILL'),
    },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('guest.service.title')}
      description={t('guest.service.subtitle')}
    >
      <div className="grid gap-3 pb-2">
        {options.map((o) => (
          <button
            key={o.type}
            type="button"
            disabled={busy !== null}
            onClick={() => call(o.type)}
            className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-ink/30 active:scale-[0.99] disabled:opacity-60"
          >
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-paper-2 text-2xl"
              aria-hidden
            >
              {o.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{o.title}</span>
              <span className="block text-sm text-muted">
                {o.pending ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-ok">
                    <CheckCircle2 className="size-3.5" />
                    {t('guest.service.onTheWay')}
                  </span>
                ) : (
                  o.text
                )}
              </span>
            </span>
            {busy === o.type && (
              <span className="size-5 animate-spin rounded-full border-2 border-line border-t-ink" />
            )}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function SessionEnded() {
  const t = useT();
  const tableCode = useGuestStore((s) => s.tableCode);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper">
      <EmptyState
        icon="🙏"
        title={t('guest.ended.title')}
        description={t('guest.ended.text')}
        action={
          tableCode ? (
            <Button variant="secondary" onClick={() => (window.location.href = `/t/${tableCode}`)}>
              {t('guest.ended.rescan')}
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}
