import type { OrderDto } from '@qr-menu/shared';
import { BellRing, Clock3 } from 'lucide-react';
import { Link } from 'react-router';
import { OrderProgress, OrderStatusBadge } from '@/components/domain';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/misc';
import { useMoney } from '@/hooks/useRestaurant';
import { useLocalized, useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useGuestSession } from './api';
import { useGuestOutlet } from './GuestLayout';
import { formatTime } from '@/lib/dates';
import { PATHS } from '@/lib/paths';

const time = (iso: string) => formatTime(new Date(iso));

/** Order tracking + running bill for the table (section 5.3). */
export function GuestOrdersPage() {
  const t = useT();
  const money = useMoney();
  const { openService } = useGuestOutlet();
  const { data: session } = useGuestSession();
  if (!session) return null;

  const orders = [...session.orders].reverse();

  if (orders.length === 0) {
    return (
      <EmptyState
        className="pt-20"
        icon="🍽"
        title={t('guest.orders.empty')}
        description={t('guest.orders.emptyHint')}
        action={
          <Link to={PATHS.menu}>
            <Button variant="brand">{t('guest.orders.openMenu')}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4 px-4 pt-5">
      <h1 className="font-display text-[32px] leading-none font-extrabold tracking-tight">
        {t('guest.orders.title')}
      </h1>

      {orders.map((o) => (
        <OrderCard key={o.id} order={o} />
      ))}

      <section className="relative overflow-hidden rounded-[1.8rem] bg-mesh p-5 text-white shadow-float">
        <img
          src="/art/1f9fe.webp"
          alt=""
          className="pointer-events-none absolute -top-2 -right-3 size-24 rotate-12 opacity-90"
        />
        <h2 className="text-sm font-bold text-white/70">{t('guest.orders.billTitle')}</h2>
        <p className="mt-1 font-display text-4xl font-extrabold tracking-tight tabular">
          {money(session.total)}
        </p>
        <dl className="mt-3 space-y-1 text-sm text-white/75">
          <div className="flex justify-between">
            <dt>{t('common.subtotal')}</dt>
            <dd className="font-semibold tabular">{money(session.subtotal)}</dd>
          </div>
          {session.serviceChargePercent > 0 && (
            <div className="flex justify-between">
              <dt>{t('common.serviceCharge', { p: session.serviceChargePercent })}</dt>
              <dd className="font-semibold tabular">{money(session.serviceCharge)}</dd>
            </div>
          )}
        </dl>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link to={PATHS.menu}>
            <Button
              block
              className="border-0 bg-white/15 text-white backdrop-blur hover:bg-white/25"
              variant="secondary"
            >
              {t('guest.orders.addMore')}
            </Button>
          </Link>
          <Button
            block
            className="bg-white text-night hover:bg-white/90"
            icon={<BellRing className="size-4" />}
            onClick={openService}
          >
            {session.status === 'BILL_REQUESTED'
              ? t('guest.service.onTheWay')
              : t('guest.service.requestBill')}
          </Button>
        </div>
      </section>
    </div>
  );
}

function OrderCard({ order }: { order: OrderDto }) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const cancelled = order.status === 'CANCELLED';

  return (
    <Card className={cn('overflow-hidden', cancelled && 'opacity-70')}>
      <div className="flex items-center justify-between gap-3 px-5 pt-4">
        <div>
          <p className="font-display text-lg font-bold tracking-tight">
            {t('guest.orders.orderNo', { n: order.number })}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted">
            <Clock3 className="size-3" aria-hidden />
            {time(order.createdAt)}
            {order.source === 'PREORDER' && (
              <span className="ml-1 font-semibold text-lapis-600">
                · {t('guest.orders.preorder')}
              </span>
            )}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {order.status === 'NEW' && (
        <div className="mx-4 mt-3 flex items-center gap-3 rounded-2xl border border-brand-500/30 bg-brand-50 p-3">
          <img src="/art/23f0.webp" alt="" className="size-9 animate-pulse" />
          <p className="text-sm font-semibold text-brand-700">{t('guest.orders.waitingConfirm')}</p>
        </div>
      )}
      {!cancelled && order.status !== 'NEW' && (
        <div className="px-4 pt-4">
          <OrderProgress order={order} />
        </div>
      )}
      {cancelled && order.cancelReason && (
        <p className="mx-5 mt-3 rounded-xl bg-late-soft px-3 py-2 text-sm text-rose-800">
          {t('guest.orders.cancelled')}: {order.cancelReason}
        </p>
      )}

      <ul className="mt-3 divide-y divide-line/60 border-t border-line/60 px-5">
        {order.items.map((i) => (
          <li
            key={i.id}
            className={cn(
              'flex justify-between gap-3 py-2.5 text-sm',
              i.cancelled && 'text-muted line-through',
            )}
          >
            <span>
              <span className="font-bold tabular">{i.quantity}×</span> {loc(i.name)}
              {i.note && <span className="block text-xs text-muted not-italic">“{i.note}”</span>}
            </span>
            <span className="font-semibold whitespace-nowrap tabular">
              {money(i.unitPrice * i.quantity)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between border-t border-line/60 bg-paper/60 px-5 py-3 text-sm">
        <span className="font-semibold text-muted">{t('common.total')}</span>
        <span className="font-extrabold tabular">{money(order.total)}</span>
      </div>
    </Card>
  );
}
