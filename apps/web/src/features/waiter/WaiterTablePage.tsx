import { ArrowLeft, DoorOpen } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, PageLoader } from '@/components/ui/misc';
import { useMoney } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { useMe } from '../auth/auth';
import { useFloor, useOpenTable, useSessionDetail } from '../staff/api';
import { SessionPanel } from '../staff/session/SessionPanel';
import { PATHS } from '@/lib/paths';

export function WaiterTablePage() {
  const { id } = useParams();
  const t = useT();
  const money = useMoney();
  const { data: me } = useMe();
  const { data: tables, isLoading } = useFloor('waiter');
  const table = tables?.find((tb) => tb.id === id);
  const { data: session } = useSessionDetail(table?.sessionId);
  const openTable = useOpenTable();

  if (isLoading) return <PageLoader />;
  if (!table) return <EmptyState className="pt-20" icon="🪑" title={t('errors.TABLE_NOT_FOUND')} />;

  return (
    <div className="px-4 pt-4">
      <Link
        to={PATHS.waiter}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted"
      >
        <ArrowLeft className="size-4" /> {t('waiter.nav.tables')}
      </Link>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t('common.tableN', { n: table.number })}
          </h1>
          <p className="text-sm text-muted">
            {table.zone.name} · {t('preorder.seats', { n: table.seats })}
          </p>
        </div>
        <div className="text-right">
          <Badge tone={table.status === 'FREE' ? 'neutral' : 'dark'}>
            {t(`status.table.${table.status}`)}
          </Badge>
          {table.sessionTotal > 0 && (
            <p className="mt-1 text-lg font-extrabold tabular">{money(table.sessionTotal)}</p>
          )}
        </div>
      </div>

      <div className="mt-5">
        {!table.sessionId ? (
          <EmptyState
            icon={<DoorOpen className="size-6" />}
            title={t('waiter.tableFree')}
            description={t('waiter.tableFreeHint')}
            action={
              <Button
                size="lg"
                variant="brand"
                loading={openTable.isPending}
                onClick={() => openTable.mutate(table.id)}
              >
                {t('waiter.openTable')}
              </Button>
            }
          />
        ) : !session ? (
          <PageLoader />
        ) : (
          <SessionPanel session={session} role={me?.role ?? 'WAITER'} />
        )}
      </div>
    </div>
  );
}
