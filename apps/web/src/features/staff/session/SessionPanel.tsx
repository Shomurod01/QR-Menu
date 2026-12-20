import type { Role, SessionDetailDto } from '@qr-menu/shared';
import { BellRing, CheckCircle2, Plus, ReceiptText } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, Segmented } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { useCloseSession, useResolveCall } from '../api';
import { AddOrderSheet } from './AddOrderSheet';
import { BillTab } from './BillTab';
import { StaffOrderCard } from './StaffOrderCard';
import { formatTime } from '@/lib/dates';

/** Everything about one table visit: calls, orders and the bill. Used by waiters and admins. */
export function SessionPanel({ session, role }: { session: SessionDetailDto; role: Role }) {
  const t = useT();
  const [tab, setTab] = useState<'orders' | 'bill'>('orders');
  const [adding, setAdding] = useState(false);
  const resolve = useResolveCall();
  // Admins watch the floor; running the table (orders, calls, freeing it) is the waiter's job.
  const readOnly = role === 'ADMIN';
  const open = session.status !== 'CLOSED' && !readOnly;

  return (
    <div className="space-y-4">
      {readOnly && (
        <p className="rounded-xl bg-paper-2 px-3 py-2 text-xs font-semibold text-muted">
          {t('staff.watchOnly')}
        </p>
      )}
      {session.calls.length > 0 && (
        <div className="space-y-2">
          {session.calls.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3 rounded-2xl bg-late-soft p-3 text-rose-900 ring-4 ring-late/35"
            >
              <BellRing className="size-5 shrink-0" />
              <p className="flex-1 text-sm font-bold">
                {c.type === 'BILL' ? t('staff.callBill') : t('staff.callWaiter')}
                <span className="ml-1 font-medium opacity-70">
                  · {formatTime(new Date(c.createdAt))}
                </span>
              </p>
              {!readOnly && (
                <Button
                  size="sm"
                  variant="primary"
                  loading={resolve.isPending}
                  onClick={() => resolve.mutate(c.id)}
                >
                  {t('staff.resolve')}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'orders', label: `${t('staff.tabs.orders')} · ${session.orders.length}` },
            { value: 'bill', label: t('staff.tabs.bill') },
          ]}
        />
        {open && tab === 'orders' && (
          <Button
            className="ml-auto"
            size="sm"
            variant="brand"
            icon={<Plus className="size-4" />}
            onClick={() => setAdding(true)}
            aria-label={t('staff.addOrder')}
          >
            <span className="hidden min-[440px]:inline">{t('staff.addOrder')}</span>
          </Button>
        )}
      </div>

      {tab === 'orders' ? (
        session.orders.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="size-6" />}
            title={t('staff.noOrdersYet')}
            description={t('staff.noOrdersHint')}
          />
        ) : (
          <div className="space-y-3">
            {[...session.orders].reverse().map((o) => (
              <StaffOrderCard key={o.id} order={o} role={role} readOnly={readOnly} />
            ))}
          </div>
        )
      ) : (
        <BillTab session={session} readOnly={readOnly} />
      )}

      {open && <FreeTableButton session={session} />}

      {open && (
        <AddOrderSheet
          open={adding}
          onClose={() => setAdding(false)}
          sessionId={session.id}
          guests={session.guests}
        />
      )}
    </div>
  );
}

/** One-tap "table is free" for when the guests have left: a single confirm, no payment questions. */
function FreeTableButton({ session }: { session: SessionDetailDto }) {
  const t = useT();
  const money = useMoney();
  const close = useCloseSession();
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <Button
        block
        size="lg"
        variant="success"
        icon={<CheckCircle2 className="size-5" />}
        onClick={() => setOpen(true)}
      >
        {t('staff.freeTable')}
      </Button>
      <p className="mt-2 text-center text-xs text-muted">{t('staff.freeTableHint')}</p>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t('staff.freeTableConfirm', { n: session.table.number })}
        footer={
          <Button
            block
            size="lg"
            variant="success"
            loading={close.isPending}
            onClick={() =>
              close.mutate(
                { sessionId: session.id, input: { payments: [] } },
                {
                  onSuccess: () => {
                    toast.success(t('staff.freeTableDone', { n: session.table.number }));
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t('staff.freeTable')}
          </Button>
        }
      >
        <p className="text-sm text-ink-2">
          {session.total > 0
            ? t('staff.freeTablePaid', { amount: money(session.total) })
            : t('staff.freeTableNothingOwed')}
        </p>
      </Sheet>
    </div>
  );
}
