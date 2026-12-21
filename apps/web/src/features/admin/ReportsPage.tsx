import { formatAmount, type ItemRankRow, type Period } from '@qr-menu/shared';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Field';
import { EmptyState, Segmented, Skeleton } from '@/components/ui/misc';
import { useMoney } from '@/hooks/useRestaurant';
import { useLocalized, useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { PageHeader } from './AdminLayout';
import { ResetReports } from './ResetReports';
import { useDailySummary, useItemRanking, useTrend } from './api';

const BRAND = 'var(--color-brand-600)';
const LAPIS = 'var(--color-brand-700)';
const GRID = 'var(--color-line)';
const today = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD in local time
const compact = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 1000
      ? `${Math.round(n / 1000)}k`
      : String(n);

/** Sales reports (sections 7.3 and 7.4). */
export function ReportsPage() {
  const t = useT();
  const money = useMoney();
  const [date, setDate] = useState(today());
  const { data: d, isLoading } = useDailySummary(date);

  return (
    <>
      <PageHeader
        title={t('admin.reports.title')}
        subtitle={t('admin.reports.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={date}
              max={today()}
              onChange={(e) => setDate(e.target.value || today())}
              className="w-44"
              aria-label={t('common.date')}
            />
            <ResetReports />
          </div>
        }
      />

      {isLoading || !d ? (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat
              label={t('admin.reports.revenue')}
              value={money(d.revenue)}
              hint={
                d.takeawayCount
                  ? t('admin.reports.takeawayPart', {
                      n: d.takeawayCount,
                      sum: money(d.takeawayRevenue),
                    })
                  : undefined
              }
              strong
            />
            <Stat
              label={t('admin.reports.orders')}
              value={String(d.ordersCount)}
              hint={t('admin.reports.cancelled', { n: d.cancelledOrders })}
            />
            <Stat
              label={t('admin.reports.tables')}
              value={String(d.sessionsCount)}
              hint={t('admin.reports.guests', { n: d.guestsCount })}
            />
            <Stat label={t('admin.reports.avgCheck')} value={money(d.avgCheck)} />
            <Stat label={t('admin.reports.avgPerGuest')} value={money(d.avgCheckPerGuest)} />
            <Stat
              label={t('admin.reports.onTime')}
              value={d.service.onTimeRate == null ? '—' : `${d.service.onTimeRate}%`}
              hint={t('admin.reports.lateN', { n: d.service.lateOrders })}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title={t('admin.reports.byHour')}
                subtitle={t('admin.reports.byHourHint')}
              />
              <div className="h-64 p-3 pr-5">
                <ResponsiveContainer>
                  <BarChart data={d.hourly.filter((h) => h.hour >= 8)} margin={{ left: 0, top: 8 }}>
                    <defs>
                      <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-brand-700)" />
                        <stop offset="100%" stopColor="var(--color-brand-400)" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis
                      dataKey="hour"
                      tickFormatter={(h: number) => `${h}:00`}
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                    />
                    <YAxis
                      tickFormatter={compact}
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      width={44}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(28,25,23,0.04)' }}
                      formatter={(v) => [money(Number(v)), t('admin.reports.revenue')]}
                      labelFormatter={(h) => `${h}:00–${Number(h) + 1}:00`}
                      contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}` }}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="url(#barGrad)"
                      radius={[10, 10, 4, 4]}
                      maxBarSize={30}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader title={t('admin.reports.payments')} />
              <div className="space-y-4 p-5">
                {d.payments.map((p) => {
                  const total = d.payments.reduce((s, x) => s + x.amount, 0) || 1;
                  const pct = Math.round((p.amount / total) * 100);
                  return (
                    <div key={p.method}>
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold">{t(`payment.${p.method}`)}</span>
                        <span className="text-muted tabular">
                          {money(p.amount)} · {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-paper-2">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            p.method === 'CASH'
                              ? 'bg-ok'
                              : p.method === 'CARD'
                                ? 'bg-lapis-500'
                                : 'bg-brand-500',
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title={t('admin.reports.waiters')}
                subtitle={t('admin.reports.waitersHint')}
              />
              <div className="overflow-x-auto p-2">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="px-3 py-2 font-semibold">{t('admin.reports.waiter')}</th>
                      <th className="px-3 py-2 text-right font-semibold">
                        {t('admin.reports.tables')}
                      </th>
                      <th className="px-3 py-2 text-right font-semibold">
                        {t('admin.reports.revenue')}
                      </th>
                      <th className="px-3 py-2 text-right font-semibold">
                        {t('admin.reports.avgDelivery')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {d.waiters.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-8 text-center text-muted">
                          {t('admin.reports.noData')}
                        </td>
                      </tr>
                    ) : (
                      d.waiters.map((w) => (
                        <tr key={w.waiterId}>
                          <td className="px-3 py-2.5 font-semibold">{w.name}</td>
                          <td className="px-3 py-2.5 text-right tabular">{w.tables}</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular">
                            {money(w.revenue)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular">
                            {w.avgDeliveryMinutes == null
                              ? '—'
                              : t('common.minutesShort', { n: w.avgDeliveryMinutes })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card>
              <CardHeader title={t('admin.service.title')} subtitle={t('admin.service.subtitle')} />
              <dl className="space-y-3 p-5 text-sm">
                {[
                  [t('admin.service.accept'), d.service.avgAcceptMinutes],
                  [t('admin.service.kitchen'), d.service.avgKitchenMinutes],
                  [t('admin.service.delivery'), d.service.avgDeliveryMinutes],
                  [t('admin.service.total'), d.service.avgTotalMinutes],
                ].map(([label, v]) => (
                  <div key={String(label)} className="flex justify-between">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-bold tabular">
                      {v == null ? '—' : t('common.minutesShort', { n: v as number })}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
        </>
      )}

      <RevenueTrend />

      <Rankings date={date} />
    </>
  );
}

function Stat({
  label,
  value,
  hint,
  strong,
}: {
  label: string;
  value: string;
  hint?: string;
  strong?: boolean;
}) {
  return (
    <Card className={cn('p-4', strong && 'border-0 bg-mesh text-white shadow-float')}>
      <p className={cn('text-xs font-semibold', strong ? 'text-white/60' : 'text-muted')}>
        {label}
      </p>
      <p className="mt-2 font-display text-xl font-extrabold tracking-tight tabular">{value}</p>
      {hint && <p className={cn('text-xs', strong ? 'text-white/60' : 'text-muted')}>{hint}</p>}
    </Card>
  );
}

function Rankings({ date }: { date: string }) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const [period, setPeriod] = useState<Period>('week');
  const { data } = useItemRanking(period, date);

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader
          title={t('admin.reports.top')}
          subtitle={data ? `${data.from} — ${data.to}` : undefined}
          action={
            <Segmented
              size="sm"
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'day', label: t('admin.reports.day') },
                { value: 'week', label: t('admin.reports.week') },
                { value: 'month', label: t('admin.reports.month') },
              ]}
            />
          }
        />
        <div className="p-5">
          {!data ? (
            <Skeleton className="h-64" />
          ) : data.top.every((r) => r.quantity === 0) ? (
            <EmptyState title={t('admin.reports.noData')} />
          ) : (
            <RankList rows={data.top} max={data.top[0]?.quantity ?? 1} tone="brand" />
          )}
        </div>
      </Card>
      <div className="space-y-6">
        <Card>
          <CardHeader title={t('admin.reports.categories')} />
          <div className="h-64 p-3 pr-5">
            {data && (
              <ResponsiveContainer>
                <BarChart
                  data={data.categories.map((c) => ({
                    name: `${c.icon} ${loc(c.name)}`,
                    revenue: c.revenue,
                  }))}
                  layout="vertical"
                  margin={{ left: 8 }}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <Tooltip
                    formatter={(v) => [money(Number(v)), t('admin.reports.revenue')]}
                    contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}` }}
                  />
                  <Bar dataKey="revenue" fill={LAPIS} radius={[4, 10, 10, 4]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title={t('admin.reports.bottom')} subtitle={t('admin.reports.bottomHint')} />
          <div className="p-5">
            {data && (
              <RankList
                rows={data.bottom.slice(0, 5)}
                max={data.top[0]?.quantity ?? 1}
                tone="muted"
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function RankList({
  rows,
  max,
  tone,
}: {
  rows: ItemRankRow[];
  max: number;
  tone: 'brand' | 'muted';
}) {
  const loc = useLocalized();
  const money = useMoney();
  return (
    <ol className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.menuItemId} className="flex items-center gap-3">
          <span
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular',
              tone === 'brand' && i < 3 ? 'bg-brand-grad text-white' : 'bg-paper-2 text-ink-2',
            )}
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-3 text-sm">
              <span className="truncate font-semibold">{loc(r.name)}</span>
              <span className="whitespace-nowrap text-muted tabular">
                {formatAmount(r.quantity)} · {money(r.revenue)}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper-2">
              <div
                className={cn(
                  'h-full rounded-full',
                  tone === 'brand' ? 'bg-brand-grad' : 'bg-stone-400',
                )}
                style={{ width: `${Math.max(2, (r.quantity / Math.max(1, max)) * 100)}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

type Granularity = 'day' | 'week' | 'month';
/** How much history each view loads and how many buckets it shows. */
const RANGE: Record<Granularity, { days: number }> = {
  day: { days: 14 },
  week: { days: 84 },
  month: { days: 366 },
};

const ymd = (d: Date) => d.toLocaleDateString('sv');
function bucketKey(date: string, g: Granularity): string {
  if (g === 'day') return date;
  const d = new Date(`${date}T00:00:00`);
  if (g === 'month') return date.slice(0, 7);
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(monday);
}

/** Revenue over time with a daily / weekly / monthly switch and totals for the shown period. */
function RevenueTrend() {
  const t = useT();
  const money = useMoney();
  const [g, setG] = useState<Granularity>('day');
  const { data: trend } = useTrend(RANGE[g].days);

  const rows = (() => {
    if (!trend) return [];
    const map = new Map<string, { key: string; revenue: number; orders: number }>();
    for (const d of trend.days) {
      const key = bucketKey(d.date, g);
      const row = map.get(key) ?? { key, revenue: 0, orders: 0 };
      row.revenue += d.revenue;
      row.orders += d.orders;
      map.set(key, row);
    }
    const list = [...map.values()];
    return g === 'month' ? list.slice(-12) : g === 'week' ? list.slice(-12) : list;
  })();

  const label = (key: string) => {
    if (g === 'month') {
      const [y, m] = key.split('-');
      return `${m}.${y!.slice(2)}`;
    }
    return key.slice(5).replace('-', '.');
  };
  const total = rows.reduce((sum, r) => sum + r.revenue, 0);
  const orders = rows.reduce((sum, r) => sum + r.orders, 0);
  const current = rows.at(-1)?.revenue ?? 0;
  const average = rows.length ? Math.round(total / rows.length) : 0;

  const titles: Record<Granularity, { title: string; hint: string; current: string }> = {
    day: {
      title: t('admin.reports.trendDay'),
      hint: t('admin.reports.trendDayHint'),
      current: t('admin.reports.currentDay'),
    },
    week: {
      title: t('admin.reports.trendWeek'),
      hint: t('admin.reports.trendWeekHint'),
      current: t('admin.reports.currentWeek'),
    },
    month: {
      title: t('admin.reports.trendMonth'),
      hint: t('admin.reports.trendMonthHint'),
      current: t('admin.reports.currentMonth'),
    },
  };

  return (
    <Card className="mt-6">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-ink">
            {titles[g].title}
          </h2>
          <p className="text-sm text-ink-2">{titles[g].hint}</p>
        </div>
        <Segmented
          value={g}
          onChange={setG}
          options={[
            { value: 'day', label: t('admin.reports.daily') },
            { value: 'week', label: t('admin.reports.weekly') },
            { value: 'month', label: t('admin.reports.monthly') },
          ]}
        />
      </div>
      <div className="grid gap-3 px-5 pt-4 sm:grid-cols-4">
        <TrendStat label={titles[g].current} value={money(current)} strong />
        <TrendStat label={t('admin.reports.periodTotal')} value={money(total)} />
        <TrendStat label={t('admin.reports.periodAverage')} value={money(average)} />
        <TrendStat label={t('admin.reports.periodOrders')} value={formatAmount(orders)} />
      </div>
      <div className="h-64 p-3 pr-5">
        {trend ? (
          <ResponsiveContainer>
            <AreaChart data={rows} margin={{ left: 0, top: 8 }}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BRAND} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="key"
                tickFormatter={label}
                tickLine={false}
                axisLine={false}
                fontSize={12}
              />
              <YAxis
                tickFormatter={compact}
                tickLine={false}
                axisLine={false}
                fontSize={12}
                width={44}
              />
              <Tooltip
                labelFormatter={(v) => label(String(v))}
                formatter={(v) => [money(Number(v)), t('admin.reports.revenue')]}
                contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}` }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke={BRAND}
                strokeWidth={2.5}
                fill="url(#rev)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <Skeleton className="h-full w-full" />
        )}
      </div>
    </Card>
  );
}

function TrendStat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-2xl px-4 py-3 ring-1',
        strong ? 'bg-brand-600 text-white ring-brand-600' : 'bg-paper-2 text-ink ring-line',
      )}
    >
      <p className={cn('text-xs font-semibold', strong ? 'text-white/90' : 'text-ink-2')}>
        {label}
      </p>
      <p className="mt-0.5 font-display text-xl font-bold tabular">{value}</p>
    </div>
  );
}
