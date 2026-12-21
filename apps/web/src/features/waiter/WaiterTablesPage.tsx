import { TABLE_STATUSES } from '@qr-menu/shared';
import { useNavigate } from 'react-router';
import { TABLE_STYLE } from '@/components/domain';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useFloor } from '../staff/api';
import { TableTile } from '../staff/TableTile';
import { PATHS } from '@/lib/paths';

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
  const active = tables.filter((tb) => tb.status !== 'FREE').length;
  const calls = tables.reduce((n, tb) => n + tb.openCalls.length, 0);
  const sales = tables.reduce((n, tb) => n + tb.sessionTotal, 0);
  const compact = (n: number) =>
    n >= 1_000_000
      ? `${(n / 1_000_000).toFixed(1)}M`
      : n >= 1000
        ? `${Math.round(n / 1000)}k`
        : String(n);

  return (
    <div className="px-4 pt-5">
      <section className="relative overflow-hidden rounded-[1.8rem] bg-mesh p-5 text-white shadow-float">
        <p className="text-sm font-semibold text-white/65">{t('waiter.myTables')}</p>
        <h1 className="mt-1 font-display text-[26px] leading-tight font-extrabold tracking-tight">
          {urgent > 0 ? t('waiter.needAttention', { n: urgent }) : t('waiter.allCalm')}
        </h1>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { label: t('waiter.stats.active'), value: String(active) },
            { label: t('waiter.stats.calls'), value: String(calls) },
            { label: t('waiter.stats.sales'), value: compact(sales) },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl bg-white/10 px-3 py-2.5 backdrop-blur">
              <p className="font-display text-xl font-extrabold tabular">{k.value}</p>
              <p className="text-[11px] font-semibold text-white/65">{k.label}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="scrollbar-none mt-4 -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {TABLE_STATUSES.map((s) => (
          <span
            key={s}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-2"
          >
            <span className={cn('size-2 rounded-full', TABLE_STYLE[s].dot)} />
            {t(`status.table.${s}`)}
            <span className="text-muted tabular">
              {tables.filter((tb) => tb.status === s).length}
            </span>
          </span>
        ))}
      </div>

      {zones.map((zone) => (
        <section key={zone} className="mt-5">
          <h2 className="mb-2.5 text-xs font-extrabold tracking-[0.14em] text-muted uppercase">
            {zone}
          </h2>
          <div className="grid grid-cols-2 gap-3 min-[420px]:grid-cols-3 sm:grid-cols-4">
            {tables
              .filter((tb) => tb.zone.name === zone)
              .map((tb) => (
                <TableTile
                  key={tb.id}
                  table={tb}
                  variant="status"
                  onClick={() => navigate(`${PATHS.waiterTables}/${tb.id}`)}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
