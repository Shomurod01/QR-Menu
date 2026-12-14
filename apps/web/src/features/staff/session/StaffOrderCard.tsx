import {
  nextStatusesFor,
  minutesBetween,
  type OrderDto,
  type OrderStatus,
  type Role,
} from '@qr-menu/shared';
import { CalendarClock, Minus, Plus, Smartphone, UserRound, X } from 'lucide-react';
import { useState } from 'react';
import { DelayBadge, OrderStatusBadge } from '@/components/domain';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney } from '@/hooks/useRestaurant';
import { useLocalized, useT, type TKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { useNow } from '@/lib/hooks';
import { useCancelItem, useOrderStatus, useUpdateItem } from '../api';
import { formatTime } from '@/lib/dates';

const ACTION_LABEL: Partial<Record<OrderStatus, TKey>> = {
  ACCEPTED: 'staff.actions.accept',
  PREPARING: 'staff.actions.startCooking',
  READY: 'staff.actions.markReady',
  DELIVERED: 'staff.actions.markDelivered',
};

const fmtTime = (iso: string) => formatTime(new Date(iso));

/** One order as staff see it, with the actions their role may take (section 8). */
export function StaffOrderCard({
  order,
  role,
  showTable,
  readOnly = false,
}: {
  order: OrderDto;
  role: Role;
  showTable?: boolean;
  /** Admin floor view: show the order, leave accepting/editing to the waiter. */
  readOnly?: boolean;
}) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const now = useNow();
  const status = useOrderStatus();
  const updateItem = useUpdateItem();
  const cancelItem = useCancelItem();
  const [cancelTarget, setCancelTarget] = useState<
    { kind: 'order' } | { kind: 'item'; itemId: string } | null
  >(null);

  const next = nextStatusesFor(order.status, role).filter((s) => s !== 'CANCELLED');
  // Waiters don't drive the kitchen steps; they only accept and deliver.
  const actions = readOnly
    ? []
    : role === 'WAITER'
      ? next.filter((s) => s === 'ACCEPTED' || s === 'DELIVERED')
      : next;
  const canCancel = !readOnly && nextStatusesFor(order.status, role).includes('CANCELLED');
  const editable =
    !readOnly && (order.status === 'NEW' || order.status === 'ACCEPTED' || role === 'ADMIN');
  const active = ['NEW', 'ACCEPTED', 'PREPARING', 'READY'].includes(order.status);
  const elapsed = minutesBetween(
    order.scheduledFor && order.scheduledFor > order.createdAt
      ? order.scheduledFor
      : order.createdAt,
    now,
  );

  return (
    <Card
      className={cn(
        'overflow-hidden',
        order.status === 'CANCELLED' && 'opacity-60',
        order.status === 'READY' && 'ring-2 ring-ok/40',
      )}
    >
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3.5">
        <p className="font-extrabold">
          {showTable && order.table ? `${t('common.tableN', { n: order.table.number })} · ` : ''}#
          {order.number}
        </p>
        <OrderStatusBadge status={order.status} />
        {active && <DelayBadge level={order.delay} minutes={elapsed} />}
        <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted">
          {order.source === 'GUEST' ? (
            <Smartphone className="size-3.5" />
          ) : order.source === 'PREORDER' ? (
            <CalendarClock className="size-3.5" />
          ) : (
            <UserRound className="size-3.5" />
          )}
          {fmtTime(order.createdAt)}
        </span>
      </div>
      {order.scheduledFor && (
        <p className="mx-4 mt-2 rounded-lg bg-lapis-50 px-2.5 py-1.5 text-xs font-semibold text-lapis-700">
          {t('staff.preorderFor', { time: fmtTime(order.scheduledFor) })}
        </p>
      )}
      {order.note && (
        <p className="mx-4 mt-2 rounded-lg bg-warn-soft px-2.5 py-1.5 text-sm font-medium text-amber-900">
          “{order.note}”
        </p>
      )}

      <ul className="mt-2 divide-y divide-line/60 px-4">
        {order.items.map((i) => (
          <li
            key={i.id}
            className={cn('flex items-center gap-2 py-2', i.cancelled && 'text-muted line-through')}
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <b className="tabular">{i.quantity}×</b> {loc(i.name)}
              </p>
              {i.note && <p className="text-xs font-semibold text-brand-700">“{i.note}”</p>}
              {i.cancelled && i.cancelReason && (
                <p className="text-xs no-underline">{i.cancelReason}</p>
              )}
            </div>
            {editable && !i.cancelled && order.status !== 'CANCELLED' && order.status !== 'PAID' ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={t('common.decrease')}
                  disabled={i.quantity <= 1 || updateItem.isPending}
                  onClick={() => updateItem.mutate({ itemId: i.id, quantity: i.quantity - 1 })}
                  className="flex size-7 items-center justify-center rounded-lg bg-paper-2 disabled:opacity-30"
                >
                  <Minus className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={t('common.increase')}
                  disabled={updateItem.isPending}
                  onClick={() => updateItem.mutate({ itemId: i.id, quantity: i.quantity + 1 })}
                  className="flex size-7 items-center justify-center rounded-lg bg-paper-2"
                >
                  <Plus className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={t('staff.cancelItem')}
                  onClick={() => setCancelTarget({ kind: 'item', itemId: i.id })}
                  className="flex size-7 items-center justify-center rounded-lg text-rose-700 hover:bg-late-soft"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <span className="text-sm font-semibold tabular">
                {money(i.unitPrice * i.quantity)}
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-2 border-t border-line/60 bg-paper/50 px-4 py-3">
        <span className="mr-auto text-sm font-extrabold tabular">{money(order.total)}</span>
        {canCancel && (
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-700"
            onClick={() => setCancelTarget({ kind: 'order' })}
          >
            {t('staff.actions.cancel')}
          </Button>
        )}
        {actions.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={s === 'DELIVERED' ? 'success' : s === 'ACCEPTED' ? 'brand' : 'primary'}
            loading={status.isPending && status.variables?.status === s}
            onClick={() => status.mutate({ orderId: order.id, status: s })}
          >
            {t(ACTION_LABEL[s] ?? 'common.save')}
          </Button>
        ))}
      </div>

      <CancelDialog
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        loading={status.isPending || cancelItem.isPending}
        onConfirm={(reason) => {
          if (!cancelTarget) return;
          const done = { onSuccess: () => setCancelTarget(null) };
          if (cancelTarget.kind === 'order')
            status.mutate({ orderId: order.id, status: 'CANCELLED', reason }, done);
          else cancelItem.mutate({ itemId: cancelTarget.itemId, reason }, done);
        }}
      />
    </Card>
  );
}

const REASONS: TKey[] = [
  'staff.reasons.guestChanged',
  'staff.reasons.soldOut',
  'staff.reasons.mistake',
  'staff.reasons.tooLong',
];

export function CancelDialog({
  open,
  onClose,
  onConfirm,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  loading?: boolean;
}) {
  const t = useT();
  const [reason, setReason] = useState('');
  return (
    <Sheet
      open={open}
      onClose={onClose}
      side="center"
      size="sm"
      title={t('staff.cancelTitle')}
      description={t('staff.cancelHint')}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t('common.back')}
          </Button>
          <Button
            variant="danger"
            disabled={reason.trim().length < 2}
            loading={loading}
            onClick={() => onConfirm(reason.trim())}
          >
            {t('staff.actions.cancel')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {REASONS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setReason(t(k))}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-semibold',
              reason === t(k) ? 'border-late bg-late-soft text-rose-800' : 'border-line',
            )}
          >
            {t(k)}
          </button>
        ))}
      </div>
      <Textarea
        className="mt-3"
        rows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t('staff.reasonPlaceholder')}
      />
    </Sheet>
  );
}
