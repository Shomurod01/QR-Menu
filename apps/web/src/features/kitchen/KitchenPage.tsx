import { minutesBetween, type OrderDto, type OrderStatus } from '@qr-menu/shared';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, ChefHat, Maximize2 } from 'lucide-react';
import { LanguageSwitcher, Logo } from '@/components/domain';
import { Button, IconButton } from '@/components/ui/Button';
import { useLocalized, useT, type TKey } from '@/i18n';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useNow } from '@/lib/hooks';
import { useRealtime } from '@/lib/realtime';
import { useStaffAlerts } from '../staff/alerts';
import { useOrderStatus } from '../staff/api';
import { ConnectionDot, LogoutButton } from '../staff/StaffChrome';
import { formatTime } from '@/lib/dates';

const COLUMNS: { status: OrderStatus; title: TKey; accent: string }[] = [
  { status: 'ACCEPTED', title: 'kitchen.columns.queue', accent: 'bg-lapis-500' },
  { status: 'PREPARING', title: 'kitchen.columns.cooking', accent: 'bg-warn' },
  { status: 'READY', title: 'kitchen.columns.ready', accent: 'bg-ok' },
];

/** Kitchen display (recommended in section 2): accepted → preparing → ready, oldest first. */
export function KitchenPage() {
  const t = useT();
  const onAlert = useStaffAlerts();
  const { connected } = useRealtime({
    onAlert: (a) => (a.kind === 'NEW_ORDER' ? onAlert(a) : undefined),
  });
  const { data: orders = [] } = useQuery({
    queryKey: ['kitchen'],
    queryFn: () => api.get<OrderDto[]>('/kitchen/orders'),
    refetchInterval: 20_000,
  });

  return (
    <div className="flex h-dvh flex-col bg-stone-950 text-stone-100">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-white/10 px-5">
        <Logo className="text-white" />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm font-bold">
          <ChefHat className="size-4" /> {t('kitchen.title')}
        </span>
        <ConnectionDot connected={connected} className="ml-2" />
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitcher tone="dark" />
          <IconButton
            label={t('kitchen.fullscreen')}
            className="text-white hover:bg-white/10"
            onClick={() => void document.documentElement.requestFullscreen?.()}
          >
            <Maximize2 className="size-5" />
          </IconButton>
          <LogoutButton className="text-white hover:bg-white/10" />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 md:grid-cols-3 md:overflow-hidden">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section
              key={col.status}
              className="flex min-h-0 flex-col rounded-3xl bg-white/[0.04] ring-1 ring-white/10"
            >
              <h2 className="flex items-center gap-2 px-4 py-3 text-sm font-extrabold tracking-wide uppercase">
                <span className={cn('size-2.5 rounded-full', col.accent)} />
                {t(col.title)}
                <span className="ml-auto rounded-full bg-white/10 px-2.5 py-0.5 text-xs tabular">
                  {list.length}
                </span>
              </h2>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
                {list.length === 0 ? (
                  <p className="py-10 text-center text-sm text-white/30">{t('kitchen.empty')}</p>
                ) : (
                  list.map((o) => <Ticket key={o.id} order={o} />)
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Ticket({ order }: { order: OrderDto }) {
  const t = useT();
  const loc = useLocalized();
  const now = useNow(10_000);
  const status = useOrderStatus();
  const start =
    order.scheduledFor && order.scheduledFor > order.createdAt
      ? order.scheduledFor
      : order.createdAt;
  const scheduledAhead = order.scheduledFor && new Date(order.scheduledFor).getTime() > now;
  const elapsed = minutesBetween(order.acceptedAt ?? start, now);
  const delayTone =
    order.delay === 'LATE'
      ? 'bg-late text-white'
      : order.delay === 'WARNING'
        ? 'bg-warn text-stone-950'
        : 'bg-white/10 text-white';

  return (
    <article
      className={cn(
        'overflow-hidden rounded-2xl bg-stone-900 ring-1 ring-white/10',
        order.delay === 'LATE' && 'ring-2 ring-late',
      )}
    >
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <span className="text-3xl leading-none font-black tabular">
          {order.table?.number ?? '—'}
        </span>
        <div className="min-w-0 text-xs leading-tight text-white/60">
          <p className="font-bold text-white/80">#{order.number}</p>
          <p className="truncate">{order.waiter?.name ?? ''}</p>
        </div>
        <span
          className={cn('ml-auto rounded-xl px-2.5 py-1 text-sm font-black tabular', delayTone)}
        >
          {scheduledAhead ? (
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="size-4" />
              {formatTime(new Date(order.scheduledFor!))}
            </span>
          ) : (
            t('common.minutesShort', { n: elapsed })
          )}
        </span>
      </div>
      {order.note && (
        <p className="bg-warn/20 px-4 py-2 text-sm font-bold text-amber-200">“{order.note}”</p>
      )}
      <ul className="space-y-1.5 px-4 py-3">
        {order.items
          .filter((i) => !i.cancelled)
          .map((i) => (
            <li key={i.id} className="text-[15px] leading-snug">
              <span className="mr-1.5 inline-flex min-w-7 justify-center rounded-md bg-white/10 px-1 font-black tabular">
                {i.quantity}
              </span>
              <span className="font-semibold">{loc(i.name)}</span>
              {i.note && (
                <span className="mt-0.5 block pl-9 text-sm font-bold text-brand-400">
                  → {i.note}
                </span>
              )}
            </li>
          ))}
      </ul>
      <div className="flex gap-2 px-3 pb-3">
        {order.status === 'ACCEPTED' && (
          <>
            <Button
              block
              variant="secondary"
              className="border-0 bg-white/10 text-white hover:bg-white/20"
              loading={status.isPending}
              onClick={() => status.mutate({ orderId: order.id, status: 'READY' })}
            >
              {t('kitchen.readyNow')}
            </Button>
            <Button
              block
              variant="brand"
              loading={status.isPending}
              onClick={() => status.mutate({ orderId: order.id, status: 'PREPARING' })}
            >
              {t('staff.actions.startCooking')}
            </Button>
          </>
        )}
        {order.status === 'PREPARING' && (
          <Button
            block
            size="lg"
            variant="success"
            loading={status.isPending}
            onClick={() => status.mutate({ orderId: order.id, status: 'READY' })}
          >
            {t('staff.actions.markReady')}
          </Button>
        )}
        {order.status === 'READY' && (
          <p className="w-full py-2 text-center text-sm font-semibold text-emerald-300">
            {t('kitchen.waitingPickup')}
          </p>
        )}
      </div>
    </article>
  );
}
