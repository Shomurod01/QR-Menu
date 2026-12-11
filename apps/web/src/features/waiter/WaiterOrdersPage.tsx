import { CheckCheck } from 'lucide-react';
import { EmptyState, Segmented, Skeleton } from '@/components/ui/misc';
import { useState } from 'react';
import { useT } from '@/i18n';
import { useMe } from '../auth/auth';
import { useActiveOrders } from '../staff/api';
import { StaffOrderCard } from '../staff/session/StaffOrderCard';

/** Action feed: new orders to confirm and ready dishes to carry out. */
export function WaiterOrdersPage() {
  const t = useT();
  const { data: me } = useMe();
  const { data: orders, isLoading } = useActiveOrders();
  const [filter, setFilter] = useState<'action' | 'all'>('action');

  const list = (orders ?? []).filter(
    (o) => filter === 'all' || o.status === 'NEW' || o.status === 'READY',
  );
  // Ready food first (it gets cold), then new orders, oldest first.
  list.sort(
    (a, b) =>
      (a.status === 'READY' ? 0 : 1) - (b.status === 'READY' ? 0 : 1) ||
      a.createdAt.localeCompare(b.createdAt),
  );

  return (
    <div className="px-4 pt-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">{t('waiter.orders')}</h1>
        <Segmented
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'action', label: t('waiter.needsAction') },
            { value: 'all', label: t('waiter.allActive') },
          ]}
        />
      </div>
      <div className="mt-4 space-y-3">
        {isLoading ? (
          <Skeleton className="h-40" />
        ) : list.length === 0 ? (
          <EmptyState icon={<CheckCheck className="size-6" />} title={t('waiter.nothingToDo')} />
        ) : (
          list.map((o) => (
            <StaffOrderCard key={o.id} order={o} role={me?.role ?? 'WAITER'} showTable />
          ))
        )}
      </div>
    </div>
  );
}
