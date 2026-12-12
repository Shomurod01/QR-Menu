import { BellRing, CheckCircle2, ReceiptText, UtensilsCrossed } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useOutletContext } from 'react-router';
import { toast } from 'sonner';
import { artUrl, LanguageSwitcher } from '@/components/domain';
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
import { useNightTheme } from '@/lib/hooks';

export interface GuestOutletContext {
  openService: () => void;
}

export const useGuestOutlet = () => useOutletContext<GuestOutletContext>();

/** Shell for a guest seated at a table: header with table info, content, bottom navigation. */
export function GuestLayout() {
  useNightTheme();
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
    <div className="min-h-dvh">
      <div className="mx-auto min-h-dvh max-w-xl pb-28">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line/50 px-4 glass">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-grad font-display text-lg font-extrabold text-white shadow-glow">
              {restaurant?.name?.[0] ?? 'Q'}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[17px] leading-tight font-bold tracking-tight">
                {restaurant?.name}
              </p>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <span
                  className={cn('size-1.5 rounded-full', connected ? 'bg-ok' : 'bg-late')}
                  aria-hidden
                />
                <span className="sr-only">
                  {connected ? t('common.online') : t('common.offline')}
                </span>
                {t('guest.header.table', { n: session.table.number })} · {session.table.zone}
              </p>
            </div>
          </div>
          <LanguageSwitcher tone="dark" />
        </header>

        <Outlet
          context={{ openService: () => setServiceOpen(true) } satisfies GuestOutletContext}
        />
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 px-4 safe-bottom"
        aria-label={t('guest.nav.label')}
      >
        <div className="mx-auto grid max-w-sm grid-cols-3 gap-1 rounded-[1.6rem] border border-white/10 p-1.5 shadow-float glass">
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
            className="flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-bold text-muted transition hover:text-ink"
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
          'relative flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-bold transition-all',
          isActive ? 'bg-brand-grad text-white shadow-glow' : 'text-muted hover:text-ink',
        )
      }
    >
      {icon}
      {label}
      {badge !== undefined && (
        <span className="absolute top-1 left-1/2 ml-2.5 flex size-4.5 items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-brand-600 ring-2 ring-paper tabular">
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
      emoji: '🛎',
      title: t('guest.service.callWaiter'),
      text: t('guest.service.callWaiterHint'),
      pending: openCalls.includes('WAITER'),
    },
    {
      type: 'BILL' as const,
      emoji: '💳',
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
            className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-4 text-left transition hover:border-brand-500/50 active:scale-[0.99] disabled:opacity-60"
          >
            <span
              className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-paper-2"
              aria-hidden
            >
              <img src={artUrl(o.emoji) ?? ''} alt="" className="size-10" />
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
    <div className="flex min-h-dvh items-center justify-center">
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
