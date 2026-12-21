import type { FloorTableDto } from '@qr-menu/shared';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  ChefHat,
  CheckCircle2,
  Clock3,
  Contact,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { DELAY_STYLE } from '@/components/domain';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageLoader, Skeleton } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney, useRestaurant } from '@/hooks/useRestaurant';
import { useT, type TKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { PATHS } from '@/lib/paths';
import { useFloor, useSessionDetail, useSummonWaiter } from '../staff/api';
import { SessionPanel } from '../staff/session/SessionPanel';
import { TableTile } from '../staff/TableTile';
import { PageHeader } from './AdminLayout';
import { useAlertFeed } from './alertsStore';
import { useDailySummary } from './api';
import { formatTime, useFormatDate } from '@/lib/dates';

const LEGEND: { key: keyof typeof DELAY_STYLE; label: TKey }[] = [
  { key: 'FREE', label: 'admin.floor.legend.free' },
  { key: 'ON_TIME', label: 'admin.floor.legend.onTime' },
  { key: 'WARNING', label: 'admin.floor.legend.waiting' },
  { key: 'LATE', label: 'admin.floor.legend.late' },
];

/** Until they are filled in, guests don't see these buttons: name them and lead to the form. */
function MissingContacts() {
  const t = useT();
  const { data: r } = useRestaurant();
  if (!r) return null;
  const missing = [
    !r.phone && t('admin.settings.phone'),
    !r.telegram && 'Telegram',
    !r.instagram && 'Instagram',
  ].filter(Boolean);
  if (missing.length === 0) return null;
  return (
    <Link
      to={PATHS.adminSettings}
      className="mb-4 flex items-center gap-3 rounded-2xl bg-brand-50 px-4 py-3 text-sm text-brand-700 ring-1 ring-brand-200"
    >
      <Contact className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        {t('admin.settings.missing', { list: missing.join(', ') })}
      </span>
      <span className="shrink-0 font-bold">{t('admin.settings.fill')}</span>
    </Link>
  );
}

/** Live floor map + today's numbers + alert feed (sections 7.1, 7.2, 7.4). */
export function DashboardPage() {
  const fmtDate = useFormatDate();
  const t = useT();
  const money = useMoney();
  const { data: tables, isLoading } = useFloor('admin');
  const { data: summary } = useDailySummary();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Always read the live table so the drawer updates when it is freed or changes state.
  const selected = tables?.find((tb) => tb.id === selectedId) ?? null;

  const busy = tables?.filter((tb) => tb.status !== 'FREE').length ?? 0;
  const late = tables?.filter((tb) => tb.delay === 'LATE').length ?? 0;
  const calls = tables?.reduce((s, tb) => s + tb.openCalls.length, 0) ?? 0;
  const zones = [...new Set((tables ?? []).map((tb) => tb.zone.name))];

  return (
    <>
      <PageHeader title={t('admin.dashboard.title')} subtitle={fmtDate(new Date(), 'weekday')} />
      <MissingContacts />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          hero
          icon={<TrendingUp />}
          label={t('admin.kpi.revenue')}
          value={summary ? money(summary.revenue) : null}
          hint={summary ? t('admin.kpi.tablesServed', { n: summary.sessionsCount }) : undefined}
        />
        <Kpi
          tone="lapis"
          icon={<Receipt />}
          label={t('admin.kpi.avgCheck')}
          value={summary ? money(summary.avgCheck) : null}
          hint={
            summary
              ? t('admin.kpi.perGuest', { amount: money(summary.avgCheckPerGuest) })
              : undefined
          }
        />
        <Kpi
          icon={<Users />}
          label={t('admin.kpi.busyTables')}
          value={tables ? `${busy} / ${tables.length}` : null}
          hint={summary ? t('admin.kpi.orders', { n: summary.ordersCount }) : undefined}
        />
        <Kpi
          tone="ok"
          icon={<Clock3 />}
          label={t('admin.kpi.onTime')}
          value={summary?.service.onTimeRate != null ? `${summary.service.onTimeRate}%` : '—'}
          hint={late > 0 ? t('admin.kpi.lateNow', { n: late }) : t('admin.kpi.noLate')}
          alert={late > 0}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader
            title={t('admin.floor.title')}
            subtitle={
              calls > 0 ? t('admin.floor.openCalls', { n: calls }) : t('admin.floor.subtitle')
            }
            action={
              <div className="hidden flex-wrap gap-3 sm:flex">
                {LEGEND.map((l) => (
                  <span
                    key={l.key}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted"
                  >
                    <span className={cn('size-2.5 rounded-full', DELAY_STYLE[l.key].dot)} />
                    {t(l.label)}
                  </span>
                ))}
              </div>
            }
          />
          <div className="p-5">
            {isLoading ? (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {Array.from({ length: 12 }, (_, i) => (
                  <Skeleton key={i} className="h-28" />
                ))}
              </div>
            ) : (
              zones.map((zone) => (
                <section key={zone} className="mb-6 last:mb-0">
                  <h3 className="mb-2.5 text-xs font-bold tracking-wider text-muted uppercase">
                    {zone}
                  </h3>
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                    {tables!
                      .filter((tb) => tb.zone.name === zone)
                      .map((tb) => (
                        <TableTile
                          key={tb.id}
                          table={tb}
                          variant="delay"
                          onClick={() => setSelectedId(tb.id)}
                          selected={selected?.id === tb.id}
                        />
                      ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <AlertFeed />
          {summary && (
            <Card>
              <CardHeader title={t('admin.service.title')} subtitle={t('admin.service.subtitle')} />
              <dl className="grid grid-cols-3 gap-2 p-5 text-center">
                <Stage label={t('admin.service.accept')} value={summary.service.avgAcceptMinutes} />
                <Stage
                  label={t('admin.service.kitchen')}
                  value={summary.service.avgKitchenMinutes}
                />
                <Stage
                  label={t('admin.service.delivery')}
                  value={summary.service.avgDeliveryMinutes}
                />
              </dl>
            </Card>
          )}
        </div>
      </div>

      <TableDrawer table={selected} onClose={() => setSelectedId(null)} />
    </>
  );
}

const KPI_TONES = {
  brand: 'bg-brand-50 text-brand-600',
  lapis: 'bg-lapis-50 text-lapis-600',
  ok: 'bg-ok-soft text-emerald-700',
  late: 'bg-late-soft text-rose-700',
} as const;

function Kpi({
  icon,
  label,
  value,
  hint,
  alert,
  hero,
  tone = 'brand',
}: {
  icon: ReactNode;
  label: string;
  value: string | null;
  hint?: string;
  alert?: boolean;
  hero?: boolean;
  tone?: keyof typeof KPI_TONES;
}) {
  return (
    <Card
      className={cn(
        'relative overflow-hidden p-5',
        hero && 'border-0 bg-mesh text-white shadow-float',
      )}
    >
      <div
        className={cn(
          'flex items-center gap-2.5 text-sm font-semibold',
          hero ? 'text-white/70' : 'text-muted',
        )}
      >
        <span
          className={cn(
            'flex size-9 items-center justify-center rounded-xl [&>svg]:size-[18px]',
            hero ? 'bg-white/15 text-white' : alert ? KPI_TONES.late : KPI_TONES[tone],
          )}
        >
          {icon}
        </span>
        {label}
      </div>
      {value === null ? (
        <Skeleton className="mt-4 h-9 w-2/3" />
      ) : (
        <p className="mt-4 font-display text-[28px] leading-none font-extrabold tracking-tight tabular">
          {value}
        </p>
      )}
      {hint && (
        <p
          className={cn(
            'mt-2 text-xs font-medium',
            hero ? 'text-white/60' : alert ? 'font-semibold text-rose-700' : 'text-muted',
          )}
        >
          {hint}
        </p>
      )}
    </Card>
  );
}

function Stage({ label, value }: { label: string; value: number | null }) {
  const t = useT();
  return (
    <div className="rounded-2xl bg-paper p-3">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1 text-base font-extrabold whitespace-nowrap tabular xl:text-lg">
        {value == null ? '—' : t('common.minutesShort', { n: value })}
      </dd>
    </div>
  );
}

const ALERT_ICON = {
  NEW_ORDER: ChefHat,
  ORDER_READY: ChefHat,
  CALL: BellRing,
  DELAY: AlertTriangle,
  PREORDER: CalendarClock,
  TABLE_FREED: CheckCircle2,
  SUMMON: BellRing,
};

function AlertFeed() {
  const t = useT();
  const items = useAlertFeed((s) => s.items);
  return (
    <Card>
      <CardHeader title={t('admin.alerts.title')} subtitle={t('admin.alerts.subtitle')} />
      <ul className="max-h-80 space-y-1 overflow-y-auto p-3">
        {items.length === 0 ? (
          <li className="px-2 py-6 text-center text-sm text-muted">{t('admin.alerts.empty')}</li>
        ) : (
          items.map((a) => {
            const Icon = ALERT_ICON[a.kind];
            const table =
              a.tableNumber != null
                ? t('common.tableN', { n: a.tableNumber })
                : t('alerts.noTable');
            const text =
              a.kind === 'DELAY'
                ? a.level === 'LATE'
                  ? t('alerts.late', { table })
                  : t('alerts.warning', { table })
                : a.kind === 'CALL'
                  ? a.callType === 'BILL'
                    ? t('alerts.billRequested', { table })
                    : t('alerts.waiterCalled', { table })
                  : a.kind === 'ORDER_READY'
                    ? t('alerts.orderReady', { table })
                    : a.kind === 'PREORDER'
                      ? t('alerts.preorder')
                      : a.kind === 'TABLE_FREED'
                        ? t('alerts.tableFreed', { table })
                        : a.kind === 'SUMMON'
                          ? t('alerts.summon', { table })
                          : t('alerts.newOrder', { table });
            return (
              <li key={a.id} className="flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-paper">
                <span
                  className={cn(
                    'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg',
                    a.kind === 'DELAY'
                      ? a.level === 'LATE'
                        ? 'bg-late-soft text-rose-700'
                        : 'bg-warn-soft text-amber-700'
                      : a.kind === 'CALL'
                        ? 'bg-brand-50 text-brand-600'
                        : a.kind === 'TABLE_FREED'
                          ? 'bg-ok-soft text-emerald-700'
                          : 'bg-paper-2 text-ink-2',
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{text}</p>
                  <p className="text-xs text-muted">{formatTime(new Date(a.createdAt))}</p>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </Card>
  );
}

function TableDrawer({ table, onClose }: { table: FloorTableDto | null; onClose: () => void }) {
  const t = useT();
  const { data: session, isLoading } = useSessionDetail(table?.sessionId);
  const summon = useSummonWaiter();
  return (
    <Sheet
      open={!!table}
      onClose={onClose}
      side="right"
      title={table ? t('common.tableN', { n: table.number }) : ''}
      description={
        table ? `${table.zone.name} · ${table.waiter?.name ?? t('admin.floor.unassigned')}` : ''
      }
    >
      {table && (
        <Button
          block
          variant="secondary"
          className="mb-4"
          icon={<BellRing className="size-4" />}
          loading={summon.isPending}
          onClick={() =>
            summon.mutate(table.id, {
              onSuccess: () => toast.success(t('admin.floor.summoned', { n: table.number })),
            })
          }
        >
          {t('admin.floor.summon')}
        </Button>
      )}
      {table && !table.sessionId ? (
        <EmptyState icon="🪑" title={t('status.table.FREE')} />
      ) : isLoading || !session ? (
        <PageLoader />
      ) : (
        <SessionPanel session={session} role="ADMIN" />
      )}
    </Sheet>
  );
}
