import { minutesBetween, type OrderDto, type OrderStatus } from '@qr-menu/shared';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, ChefHat, Maximize2, ShoppingBag } from 'lucide-react';
import { LanguageSwitcher, Logo } from '@/components/domain';
import { Button, IconButton } from '@/components/ui/Button';
import { useLocalized, useT, type TKey } from '@/i18n';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useNow } from '@/lib/hooks';
import { useRealtime } from '@/lib/realtime';
import { useRestaurant } from '@/hooks/useRestaurant';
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
  const { data: restaurant } = useRestaurant();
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
    <div className="flex h-dvh flex-col bg-slate-100 text-ink">
      <header className="flex h-16 shrink-0 items-center gap-4 border-b border-line bg-surface px-5">
        <Logo name={restaurant?.name} className="text-lg text-ink" />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">
          <ChefHat className="size-4" /> {t('kitchen.title')}
        </span>
        <ConnectionDot connected={connected} className="ml-2" />
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitcher />
          <IconButton
            label={t('kitchen.fullscreen')}
            className="text-ink-2 hover:bg-paper-2"
            onClick={() => void document.documentElement.requestFullscreen?.()}
          >
            <Maximize2 className="size-5" />
          </IconButton>
          <LogoutButton className="text-ink-2 hover:bg-paper-2" />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 md:grid-cols-3 md:overflow-hidden">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section
              key={col.status}
              className="flex min-h-0 flex-col rounded-[1.8rem] bg-paper-2 ring-1 ring-slate-300"
            >
              <h2 className="flex items-center gap-2.5 border-b border-line px-5 py-4 font-display text-xl font-bold tracking-tight text-ink">
                <span className={cn('size-3 rounded-full ring-4 ring-white', col.accent)} />
                {t(col.title)}
                <span className="ml-auto rounded-full bg-brand-600 px-3 py-0.5 text-sm font-bold text-white tabular">
                  {list.length}
                </span>
              </h2>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
                {list.length === 0 ? (
                  <p className="py-10 text-center text-base font-semibold text-ink-2">
                    {t('kitchen.empty')}
                  </p>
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
      ? 'bg-late text-white shadow-[0_0_24px_rgb(229_40_79/0.6)]'
      : order.delay === 'WARNING'
        ? 'bg-warn text-ink'
        : 'bg-paper-2 text-ink';

  return (
    <article
      className={cn(
        'relative overflow-hidden rounded-[1.4rem] bg-surface shadow-md ring-1 ring-slate-300',
        order.delay === 'LATE' && 'ring-2 ring-late',
      )}
    >
      <div className="h-1 bg-paper-2">
        <div
          className={cn(
            'h-full transition-all',
            order.delay === 'LATE' ? 'bg-late' : order.delay === 'WARNING' ? 'bg-warn' : 'bg-ok',
          )}
          style={{ width: `${Math.min(100, (elapsed / Math.max(1, order.targetMinutes)) * 100)}%` }}
        />
      </div>
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 font-display text-2xl leading-none font-extrabold tabular">
          {order.takeaway ? <ShoppingBag className="size-6" /> : (order.table?.number ?? '—')}
        </span>
        <div className="min-w-0 text-xs leading-tight text-muted">
          <p className="font-bold text-ink">#{order.number}</p>
          {order.takeaway && <p className="font-bold text-amber-700">{t('preorder.takeaway')}</p>}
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
        <p className="bg-warn-soft px-4 py-2 text-sm font-bold text-amber-900">“{order.note}”</p>
      )}
      <ul className="space-y-1.5 px-4 py-3">
        {order.items
          .filter((i) => !i.cancelled)
          .map((i) => (
            <li key={i.id} className="text-[15px] leading-snug">
              <span className="mr-2 inline-flex min-w-7 justify-center rounded-lg bg-brand-grad px-1 font-black text-white tabular">
                {i.quantity}
              </span>
              <span className="font-semibold">{loc(i.name)}</span>
              {i.note && (
                <span className="mt-0.5 block pl-9 text-sm font-bold text-brand-700">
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
          <p className="w-full py-2 text-center text-sm font-semibold text-emerald-700">
            {t('kitchen.waitingPickup')}
          </p>
        )}
      </div>
    </article>
  );
}
