import { TABLE_STATUSES } from '@qr-menu/shared';
import { useNavigate } from 'react-router';
import { TABLE_STYLE } from '@/components/domain';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useFloor } from '../staff/api';
import { TableTile } from '../staff/TableTile';

/** "My tables" (section 6): colour-coded by state, calls pulse until handled. */
export function WaiterTablesPage() {
  const t = useT();
  const navigate = useNavigate();
  const { data: tables, isLoading } = useFloor('waiter');

  if (isLoading) {
    return (
      <div className="grid grid-cols-3 gap-3 p-4">
        {Array.from({ length: 9 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }
  if (!tables?.length)
    return (
      <EmptyState
        className="pt-20"
        icon="🪑"
        title={t('waiter.noTables')}
        description={t('waiter.noTablesHint')}
      />
    );

  const urgent = tables.filter(
    (tb) => tb.openCalls.length || tb.status === 'FOOD_READY' || tb.status === 'WAITING_ORDER',
  ).length;
  const zones = [...new Set(tables.map((tb) => tb.zone.name))];

  return (
    <div className="px-4 pt-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t('waiter.myTables')}</h1>
          <p className="text-sm text-muted">
            {urgent > 0 ? t('waiter.needAttention', { n: urgent }) : t('waiter.allCalm')}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5">
        {TABLE_STATUSES.map((s) => (
          <span
            key={s}
            className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-muted"
          >
            <span className={cn('size-2.5 rounded-full', TABLE_STYLE[s].dot)} />
            {t(`status.table.${s}`)}
          </span>
        ))}
      </div>

      {zones.map((zone) => (
        <section key={zone} className="mt-5">
          <h2 className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">{zone}</h2>
          <div className="grid grid-cols-2 gap-3 min-[420px]:grid-cols-3 sm:grid-cols-4">
            {tables
              .filter((tb) => tb.zone.name === zone)
              .map((tb) => (
                <TableTile
                  key={tb.id}
                  table={tb}
                  variant="status"
                  onClick={() => navigate(`/waiter/tables/${tb.id}`)}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
