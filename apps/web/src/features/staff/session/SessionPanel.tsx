import type { Role, SessionDetailDto } from '@qr-menu/shared';
import { BellRing, Plus, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, Segmented } from '@/components/ui/misc';
import { useT } from '@/i18n';
import { useResolveCall } from '../api';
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
  const open = session.status !== 'CLOSED';

  return (
    <div className="space-y-4">
      {session.calls.length > 0 && (
        <div className="space-y-2">
          {session.calls.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3 rounded-2xl bg-late-soft p-3 text-rose-900 animate-pulse-ring"
            >
              <BellRing className="size-5 shrink-0" />
              <p className="flex-1 text-sm font-bold">
                {c.type === 'BILL' ? t('staff.callBill') : t('staff.callWaiter')}
                <span className="ml-1 font-medium opacity-70">
                  · {formatTime(new Date(c.createdAt))}
                </span>
              </p>
              <Button
                size="sm"
                variant="primary"
                loading={resolve.isPending}
                onClick={() => resolve.mutate(c.id)}
              >
                {t('staff.resolve')}
              </Button>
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
              <StaffOrderCard key={o.id} order={o} role={role} />
            ))}
          </div>
        )
      ) : (
        <BillTab session={session} />
      )}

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
