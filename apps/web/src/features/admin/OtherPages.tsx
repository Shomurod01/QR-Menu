import {
  ORDER_GUARD_MODES,
  ORDER_STATUSES,
  ROLES,
  stageDurations,
  type CreateStaffInput,
  type OrderDto,
  type PreOrderDto,
  type PreOrderStatus,
  type SettingsInput,
  type StaffDto,
} from '@qr-menu/shared';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Phone,
  Plus,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { OrderStatusBadge } from '@/components/domain';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, NumberInput, Select, Switch, Textarea } from '@/components/ui/Field';
import { EmptyState, PageLoader, Skeleton, Segmented } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney } from '@/hooks/useRestaurant';
import { useLocalized, useT } from '@/i18n';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useQueryClient } from '@tanstack/react-query';
import { StaffOrderCard } from '../staff/session/StaffOrderCard';
import { useFloor } from '../staff/api';
import { RestaurantInfo } from '../guest/RestaurantInfo';
import { PageHeader } from './AdminLayout';
import { PinDialog } from './PinDialog';
import { useAdminMutation, useOrderHistory, usePreorders, useSettings, useStaff } from './api';
import { formatTime, useFormatDate } from '@/lib/dates';

const fmtTime = (iso: string | null) => (iso ? formatTime(new Date(iso)) : '—');
const mins = (ms: number | null) => (ms == null ? null : Math.round(ms / 60_000));

// ───────────────────────── Orders history (section 7.5) ─────────────────────────
export function OrdersPage() {
  const t = useT();
  const money = useMoney();
  const { data: tables } = useFloor('admin');
  const [filters, setFilters] = useState({
    status: '',
    date: new Date().toLocaleDateString('sv'),
    tableId: '',
    page: 1,
  });
  const { data, isLoading, isFetching } = useOrderHistory({
    status: filters.status || undefined,
    date: filters.date || undefined,
    tableId: filters.tableId || undefined,
    page: filters.page,
  });
  const [open, setOpen] = useState<OrderDto | null>(null);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const set = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  // Keep the open drawer in sync with fresh data.
  useEffect(() => {
    if (open && data) setOpen(data.items.find((o) => o.id === open.id) ?? open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  return (
    <>
      <PageHeader title={t('admin.orders.title')} subtitle={t('admin.orders.subtitle')} />
      <Card className="mb-4 flex flex-wrap gap-3 p-3">
        <Input
          type="date"
          value={filters.date}
          onChange={(e) => set({ date: e.target.value })}
          className="w-44"
          aria-label={t('common.date')}
        />
        <Select
          value={filters.status}
          onChange={(e) => set({ status: e.target.value })}
          className="w-48"
          aria-label={t('admin.orders.status')}
        >
          <option value="">{t('admin.orders.allStatuses')}</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.order.${s}`)}
            </option>
          ))}
        </Select>
        <Select
          value={filters.tableId}
          onChange={(e) => set({ tableId: e.target.value })}
          className="w-40"
          aria-label={t('admin.tables.number')}
        >
          <option value="">{t('admin.orders.allTables')}</option>
          {tables?.map((tb) => (
            <option key={tb.id} value={tb.id}>
              {t('common.tableN', { n: tb.number })}
            </option>
          ))}
        </Select>
        {isFetching && (
          <span className="self-center text-xs text-muted">{t('common.loading')}</span>
        )}
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <EmptyState icon="🧾" title={t('admin.orders.empty')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-paper/70">
                <tr className="text-left text-xs text-muted">
                  <th className="px-4 py-2.5 font-semibold">#</th>
                  <th className="px-3 py-2.5 font-semibold">{t('admin.tables.number')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('admin.orders.status')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('admin.orders.timeline')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('admin.orders.where')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('admin.tables.waiter')}</th>
                  <th className="px-4 py-2.5 text-right font-semibold">{t('common.total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.items.map((o) => {
                  const d = stageDurations(o);
                  const kitchen = mins(d.kitchenMs);
                  const delivery = mins(d.deliveryMs);
                  return (
                    <tr
                      key={o.id}
                      className="cursor-pointer hover:bg-paper/60"
                      onClick={() => setOpen(o)}
                    >
                      <td className="px-4 py-3 font-bold tabular">{o.number}</td>
                      <td className="px-3 py-3 font-semibold">{o.table ? o.table.number : '—'}</td>
                      <td className="px-3 py-3">
                        <OrderStatusBadge status={o.status} />
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap text-muted tabular">
                        {fmtTime(o.createdAt)} → {fmtTime(o.acceptedAt)} → {fmtTime(o.readyAt)} →{' '}
                        {fmtTime(o.deliveredAt)}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {kitchen != null && (
                          <span
                            className={cn(
                              'mr-2 font-semibold',
                              kitchen > o.targetMinutes ? 'text-rose-700' : 'text-muted',
                            )}
                          >
                            {t('admin.orders.kitchenMin', { n: kitchen })}
                          </span>
                        )}
                        {delivery != null && (
                          <span
                            className={cn(
                              'font-semibold',
                              delivery > 5 ? 'text-amber-700' : 'text-muted',
                            )}
                          >
                            {t('admin.orders.deliveryMin', { n: delivery })}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">{o.waiter?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-right font-bold tabular">{money(o.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > data.pageSize && (
          <div className="flex items-center justify-between border-t border-line/60 px-4 py-3 text-sm">
            <span className="text-muted">
              {t('admin.orders.pageOf', { page: filters.page, pages, total: data.total })}
            </span>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="secondary"
                disabled={filters.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                aria-label={t('common.previous')}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={filters.page >= pages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                aria-label={t('common.next')}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        side="right"
        title={open ? t('guest.orders.orderNo', { n: open.number }) : ''}
      >
        {open && <StaffOrderCard order={open} role="ADMIN" showTable />}
      </Sheet>
    </>
  );
}

// ───────────────────────── Pre-orders (section 5.4) ─────────────────────────
const PRE_TONE: Record<PreOrderStatus, Tone> = {
  PENDING: 'brand',
  CONFIRMED: 'ok',
  SEATED: 'lapis',
  CANCELLED: 'late',
};

const PREORDER_STAGES = ['new', 'progress', 'ready', 'done', 'cancelled'] as const;
type PreorderStage = (typeof PREORDER_STAGES)[number];

/** Which tab a pre-order sits in: waiting for approval, cooking, ready, handed over, cancelled. */
function preorderStage(p: PreOrderDto): PreorderStage {
  if (p.status === 'CANCELLED') return 'cancelled';
  if (p.status === 'PENDING') return 'new';
  if (['DELIVERED', 'PAID'].includes(p.order.status) || (p.order.takeaway && p.status === 'SEATED'))
    return 'done';
  if (p.order.status === 'READY') return 'ready';
  return 'progress';
}

/** After approval: where the kitchen is with this pre-order. */
function PreorderProgress({ order }: { order: OrderDto }) {
  const t = useT();
  const at = { NEW: 0, ACCEPTED: 1, PREPARING: 2, READY: 3, DELIVERED: 4, PAID: 4, CANCELLED: -1 }[
    order.status
  ];
  const steps = [
    'preorder.progress.accepted',
    'preorder.progress.preparing',
    'preorder.progress.ready',
    order.takeaway ? 'admin.preorders.pickedUp' : 'admin.preorders.served',
  ] as const;
  return (
    <ol
      className="mx-4 mb-3 grid grid-cols-[1fr_1.45fr_1fr_1fr] gap-1.5"
      aria-label={t('preorder.progress.title')}
    >
      {steps.map((k, i) => {
        const done = at >= i + 1;
        const current = at === i + 1;
        return (
          <li key={k} className="grid gap-1 text-center">
            <span
              className={cn(
                'h-1.5 rounded-full',
                done ? (current && i < 3 ? 'bg-brand-500' : 'bg-ok') : 'bg-line',
              )}
            />
            <span
              className={cn(
                'text-[11px] leading-tight font-semibold',
                done ? 'text-ink' : 'text-muted',
                current && 'font-extrabold',
              )}
            >
              {t(k)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function PreordersPage() {
  const fmtDate = useFormatDate();
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const { data: list, isLoading } = usePreorders();
  const { data: tables } = useFloor('admin');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [stage, setStage] = useState<PreorderStage>('new');
  const update = useAdminMutation(
    (v: { id: string; status?: PreOrderStatus; tableId?: string | null; reason?: string }) =>
      api.patch(`/admin/preorders/${v.id}`, {
        status: v.status,
        tableId: v.tableId,
        reason: v.reason,
      }),
    ['preorders', 'kitchen'],
    t('common.saved'),
  );

  if (isLoading) return <PageLoader />;
  const counts = Object.fromEntries(PREORDER_STAGES.map((s) => [s, 0])) as Record<
    PreorderStage,
    number
  >;
  for (const p of list ?? []) counts[preorderStage(p)] += 1;
  const byDay = new Map<string, NonNullable<typeof list>>();
  for (const p of (list ?? []).filter((x) => preorderStage(x) === stage)) {
    const key = fmtDate(p.arrivalAt, 'weekday');
    byDay.set(key, [...(byDay.get(key) ?? []), p]);
  }

  return (
    <>
      <PageHeader title={t('admin.preorders.title')} subtitle={t('admin.preorders.subtitle')} />
      <div className="scrollbar-none -mx-1 mb-5 overflow-x-auto px-1">
        <Segmented
          value={stage}
          onChange={setStage}
          options={PREORDER_STAGES.map((s) => ({
            value: s,
            label: (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                {t(`admin.preorders.stages.${s}`)}
                <span
                  className={cn(
                    'min-w-5 rounded-full px-1.5 text-xs font-extrabold tabular',
                    s === 'new' && counts[s] > 0 ? 'bg-accent-500 text-on-accent' : 'bg-ink/10',
                  )}
                >
                  {counts[s]}
                </span>
              </span>
            ),
          }))}
        />
      </div>
      {byDay.size === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarClock className="size-6" />}
            title={
              (list ?? []).length ? t('admin.preorders.stageEmpty') : t('admin.preorders.empty')
            }
            description={(list ?? []).length ? undefined : t('admin.preorders.emptyHint')}
          />
        </Card>
      ) : (
        [...byDay.entries()].map(([day, items]) => (
          <section key={day} className="mb-8">
            <h2 className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">{day}</h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((p) => (
                <Card key={p.id} className="flex flex-col">
                  <div className="flex items-start justify-between gap-3 p-4">
                    <div>
                      <p className="text-2xl font-extrabold tabular">{fmtTime(p.arrivalAt)}</p>
                      <p className="font-bold">{p.customerName}</p>
                      <p className="mt-0.5 flex items-center gap-3 text-xs text-muted">
                        <a
                          href={`tel:${p.phone}`}
                          className="inline-flex items-center gap-1 hover:text-ink"
                        >
                          <Phone className="size-3" /> {p.phone}
                        </a>
                        {!p.order.takeaway && (
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3" /> {p.partySize}
                          </span>
                        )}
                      </p>
                      <Badge tone={p.order.takeaway ? 'warn' : 'lapis'} className="mt-1.5">
                        {t(p.order.takeaway ? 'preorder.takeaway' : 'preorder.dineIn')}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <Badge tone={PRE_TONE[p.status]} dot>
                        {p.order.takeaway && p.status === 'SEATED'
                          ? t('admin.preorders.pickedUp')
                          : t(`status.preorder.${p.status}`)}
                      </Badge>
                      <p className="mt-1 font-mono text-xs text-muted">{p.code}</p>
                    </div>
                  </div>
                  <ul className="border-t border-line/60 px-4 py-2 text-sm">
                    {p.order.items.map((i) => (
                      <li key={i.id} className="flex justify-between py-1">
                        <span>
                          <b className="tabular">{i.quantity}×</b> {loc(i.name)}
                        </span>
                        <span className="text-muted tabular">
                          {money(i.unitPrice * i.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {p.note && (
                    <p className="mx-4 mb-2 rounded-lg bg-warn-soft px-2.5 py-1.5 text-xs text-amber-900">
                      “{p.note}”
                    </p>
                  )}
                  {p.status !== 'PENDING' && p.status !== 'CANCELLED' && (
                    <PreorderProgress order={p.order} />
                  )}
                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line/60 bg-paper/50 p-3">
                    {!p.order.takeaway && (
                      <Select
                        value={p.table?.id ?? ''}
                        disabled={p.status === 'SEATED' || p.status === 'CANCELLED'}
                        onChange={(e) =>
                          update.mutate({ id: p.id, tableId: e.target.value || null })
                        }
                        className="h-9 w-36 text-sm"
                        aria-label={t('preorder.table')}
                      >
                        <option value="">{t('preorder.anyTable')}</option>
                        {tables?.map((tb) => (
                          <option key={tb.id} value={tb.id}>
                            {t('common.tableN', { n: tb.number })}
                          </option>
                        ))}
                      </Select>
                    )}
                    <span className="mr-auto text-sm font-extrabold tabular">
                      {money(p.order.total)}
                    </span>
                    {p.status === 'PENDING' && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-700"
                          onClick={() => setRejecting(p.id)}
                        >
                          {t('admin.preorders.reject')}
                        </Button>
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => update.mutate({ id: p.id, status: 'CONFIRMED' })}
                        >
                          {t('admin.preorders.confirm')}
                        </Button>
                      </>
                    )}
                    {p.order.takeaway && p.status === 'CONFIRMED' && (
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => update.mutate({ id: p.id, status: 'SEATED' })}
                      >
                        {t('admin.preorders.handedOver')}
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))
      )}
      {rejecting && (
        <RejectDialog
          busy={update.isPending}
          onClose={() => setRejecting(null)}
          onReject={(reason) =>
            update.mutate(
              { id: rejecting, status: 'CANCELLED', reason },
              { onSuccess: () => setRejecting(null) },
            )
          }
        />
      )}
    </>
  );
}

const REJECT_REASONS = [
  'admin.preorders.reasons.soldOut',
  'admin.preorders.reasons.full',
  'admin.preorders.reasons.closed',
  'admin.preorders.reasons.noContact',
] as const;

/** Turning a pre-order down: pick a reason (or write one); the guest sees it. */
function RejectDialog({
  busy,
  onClose,
  onReject,
}: {
  busy: boolean;
  onClose: () => void;
  onReject: (reason: string) => void;
}) {
  const t = useT();
  const [choice, setChoice] = useState<string>(REJECT_REASONS[0]);
  const [other, setOther] = useState('');
  const reason = choice === 'other' ? other.trim() : t(choice as (typeof REJECT_REASONS)[number]);
  return (
    <Sheet
      open
      onClose={onClose}
      side="center"
      size="sm"
      title={t('admin.preorders.rejectTitle')}
      description={t('admin.preorders.rejectHint')}
      footer={
        <Button
          block
          variant="danger"
          loading={busy}
          disabled={!reason}
          onClick={() => onReject(reason)}
        >
          {t('admin.preorders.reject')}
        </Button>
      }
    >
      <div className="grid gap-2" role="radiogroup">
        {[...REJECT_REASONS, 'other' as const].map((k) => (
          <label
            key={k}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-sm font-semibold',
              choice === k ? 'border-accent-500 bg-accent-50' : 'border-line',
            )}
          >
            <input
              type="radio"
              name="reject-reason"
              className="accent-accent-500"
              checked={choice === k}
              onChange={() => setChoice(k)}
            />
            {k === 'other' ? t('admin.preorders.reasons.other') : t(k)}
          </label>
        ))}
        {choice === 'other' && (
          <Textarea
            autoFocus
            rows={2}
            maxLength={200}
            value={other}
            onChange={(e) => setOther(e.target.value)}
            placeholder={t('admin.preorders.reasons.otherPlaceholder')}
          />
        )}
      </div>
    </Sheet>
  );
}

// ───────────────────────── Staff (section 7.5) ─────────────────────────
const ROLE_TONE: Record<StaffDto['role'], Tone> = {
  ADMIN: 'dark',
  WAITER: 'lapis',
  KITCHEN: 'warn',
};

export function StaffPage() {
  const t = useT();
  const { data: staff, isLoading } = useStaff();
  const [editing, setEditing] = useState<StaffDto | 'new' | null>(null);
  const [pinFor, setPinFor] = useState<StaffDto | null>(null);
  if (isLoading || !staff) return <PageLoader />;

  return (
    <>
      <PageHeader
        title={t('admin.staff.title')}
        subtitle={t('admin.staff.subtitle')}
        actions={
          <Button
            variant="brand"
            icon={<Plus className="size-4" />}
            onClick={() => setEditing('new')}
          >
            {t('admin.staff.new')}
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-paper/70">
              <tr className="text-left text-xs text-muted">
                <th className="px-5 py-2.5 font-semibold">{t('admin.staff.name')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('admin.staff.role')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('admin.staff.tables')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('admin.staff.shift')}</th>
                <th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {staff.map((s) => (
                <tr key={s.id} className={cn(!s.active && 'opacity-50')}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-full bg-paper-2 font-bold">
                        {s.name.slice(0, 1)}
                      </span>
                      <div>
                        <p className="font-bold">{s.name}</p>
                        <p className="text-xs text-muted">@{s.username}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={ROLE_TONE[s.role]}>{t(`roles.${s.role}`)}</Badge>
                  </td>
                  <td className="px-3 py-3 tabular">{s.role === 'WAITER' ? s.tablesCount : '—'}</td>
                  <td className="px-3 py-3">
                    {s.active ? (
                      s.onShift ? (
                        <Badge tone="ok" dot>
                          {t('admin.staff.onShift')}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted">{t('admin.staff.offShift')}</span>
                      )
                    ) : (
                      <Badge tone="late">{t('admin.staff.inactive')}</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<KeyRound className="size-4" />}
                      onClick={() => setPinFor(s)}
                      className="mr-2"
                    >
                      {t('admin.pin.button')}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>
                      {t('common.edit')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {editing && (
        <StaffEditor member={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}
      {pinFor && <PinDialog person={pinFor} onClose={() => setPinFor(null)} />}
    </>
  );
}

function StaffEditor({ member, onClose }: { member: StaffDto | null; onClose: () => void }) {
  const t = useT();
  const [form, setForm] = useState<CreateStaffInput & { active: boolean }>({
    name: member?.name ?? '',
    username: member?.username ?? '',
    pin: '',
    role: member?.role ?? 'WAITER',
    phone: member?.phone ?? '',
    active: member?.active ?? true,
  });
  const save = useAdminMutation(
    (body: typeof form) => {
      const payload = {
        ...body,
        phone: body.phone || undefined,
        pin: body.pin || undefined,
      };
      return member
        ? api.put(`/admin/staff/${member.id}`, payload)
        : api.post('/admin/staff', payload);
    },
    ['staff', 'floor'],
    t('common.saved'),
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(form, { onSuccess: onClose });
  };

  return (
    <Sheet
      open
      onClose={onClose}
      side="center"
      size="sm"
      title={member ? member.name : t('admin.staff.new')}
      footer={
        <Button block type="submit" form="staff-form" variant="brand" loading={save.isPending}>
          {t('common.save')}
        </Button>
      }
    >
      <form id="staff-form" onSubmit={submit} className="space-y-4">
        <Field label={t('admin.staff.name')}>
          {(id) => (
            <Input
              id={id}
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('login.username')}>
            {(id) => (
              <Input
                id={id}
                required
                minLength={3}
                autoCapitalize="none"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              />
            )}
          </Field>
          <Field label={t('admin.staff.role')}>
            {(id) => (
              <Select
                id={id}
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({ ...f, role: e.target.value as StaffDto['role'] }))
                }
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`roles.${r}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field
          label={t('login.pin')}
          hint={member ? t('admin.staff.pinKeep') : t('admin.staff.pinHint')}
        >
          {(id) => (
            <Input
              id={id}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              required={!member}
              pattern="[0-9]{4}"
              maxLength={4}
              value={form.pin}
              onChange={(e) =>
                setForm((f) => ({ ...f, pin: e.target.value.replace(/\D/g, '').slice(0, 4) }))
              }
            />
          )}
        </Field>
        <Field label={t('admin.staff.phone')}>
          {(id) => (
            <Input
              id={id}
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          )}
        </Field>
        {member && (
          <div className="flex items-center justify-between rounded-2xl bg-paper p-4">
            <span className="font-semibold">{t('admin.staff.active')}</span>
            <Switch
              checked={form.active}
              onChange={(v) => setForm((f) => ({ ...f, active: v }))}
              label={t('admin.staff.active')}
            />
          </div>
        )}
      </form>
    </Sheet>
  );
}

// ───────────────────────── Settings ─────────────────────────
/** Settings card for the second admin PIN that guards reports, staff, tables and settings. */
function VaultPinCard() {
  const t = useT();
  const [pin, setPin] = useState('');
  const [repeat, setRepeat] = useState('');
  const save = useAdminMutation(
    (value: string) => api.put('/admin/vault/pin', { pin: value }),
    ['vault'],
    t('vault.changed'),
  );
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4);
  const ready = pin.length === 4 && pin === repeat;
  return (
    <Card>
      <CardHeader title={t('vault.cardTitle')} subtitle={t('vault.cardText')} />
      <div className="grid items-end gap-4 p-5 sm:grid-cols-[1fr_1fr_auto]">
        <Field label={t('vault.newPin')}>
          {(id) => (
            <Input
              id={id}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={pin}
              onChange={(e) => setPin(digits(e.target.value))}
            />
          )}
        </Field>
        <Field
          label={t('admin.pin.repeat')}
          error={repeat.length === 4 && repeat !== pin ? t('admin.pin.mismatch') : undefined}
        >
          {(id) => (
            <Input
              id={id}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(digits(e.target.value))}
            />
          )}
        </Field>
        <Button
          type="button"
          variant="secondary"
          disabled={!ready}
          loading={save.isPending}
          onClick={() =>
            save.mutate(pin, {
              onSuccess: () => {
                setPin('');
                setRepeat('');
              },
            })
          }
        >
          {t('vault.change')}
        </Button>
      </div>
    </Card>
  );
}

export function SettingsPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data } = useSettings();
  const [form, setForm] = useState<SettingsInput | null>(null);
  useEffect(() => {
    if (data) setForm(data);
  }, [data]);
  const save = useAdminMutation(
    (body: SettingsInput) => api.put('/admin/settings', body),
    ['settings'],
    t('common.saved'),
  );

  if (!form) return <PageLoader />;
  const set = <K extends keyof SettingsInput>(k: K, v: SettingsInput[K]) =>
    setForm((f) => (f ? { ...f, [k]: v } : f));

  return (
    <>
      <PageHeader title={t('admin.settings.title')} subtitle={t('admin.settings.subtitle')} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form, {
            onSuccess: () => void qc.invalidateQueries({ queryKey: ['restaurant'] }),
          });
        }}
        className="grid max-w-5xl gap-6"
      >
        <Card>
          <CardHeader
            title={t('admin.settings.contacts')}
            subtitle={t('admin.settings.contactsHint')}
          />
          <div className="grid gap-6 p-5 lg:grid-cols-[1fr_22rem]">
            <div className="grid content-start gap-4 sm:grid-cols-2">
              <Field label={t('admin.settings.phone')}>
                {(id) => (
                  <Input
                    id={id}
                    type="tel"
                    value={form.phone}
                    placeholder={t('admin.settings.phonePlaceholder')}
                    onChange={(e) => set('phone', e.target.value)}
                  />
                )}
              </Field>
              <Field label={t('admin.settings.openHours')}>
                {(id) => (
                  <Input
                    id={id}
                    value={form.openHours}
                    placeholder={t('admin.settings.openHoursPlaceholder')}
                    onChange={(e) => set('openHours', e.target.value)}
                  />
                )}
              </Field>
              <Field label={t('admin.settings.telegram')}>
                {(id) => (
                  <Input
                    id={id}
                    value={form.telegram}
                    placeholder={t('admin.settings.telegramPlaceholder')}
                    onChange={(e) => set('telegram', e.target.value)}
                  />
                )}
              </Field>
              <Field label={t('admin.settings.instagram')}>
                {(id) => (
                  <Input
                    id={id}
                    value={form.instagram}
                    placeholder={t('admin.settings.instagramPlaceholder')}
                    onChange={(e) => set('instagram', e.target.value)}
                  />
                )}
              </Field>
              <Field label={t('admin.settings.address')}>
                {(id) => (
                  <Input
                    id={id}
                    value={form.address}
                    placeholder={t('admin.settings.addressPlaceholder')}
                    onChange={(e) => set('address', e.target.value)}
                  />
                )}
              </Field>
              <Field label={t('admin.settings.mapPlace')} hint={t('admin.settings.mapPlaceHint')}>
                {(id) => (
                  <Input
                    id={id}
                    value={form.mapPlace}
                    placeholder={t('admin.settings.mapPlacePlaceholder')}
                    onChange={(e) => set('mapPlace', e.target.value)}
                  />
                )}
              </Field>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-ink-2">{t('admin.settings.preview')}</p>
              <RestaurantInfo preview={{ ...form, name: form.restaurantName }} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('admin.settings.general')} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label={t('admin.settings.name')}>
              {(id) => (
                <Input
                  id={id}
                  required
                  value={form.restaurantName}
                  onChange={(e) => set('restaurantName', e.target.value)}
                />
              )}
            </Field>
            <Field label={t('admin.settings.currency')}>
              {(id) => (
                <Input
                  id={id}
                  required
                  value={form.currency}
                  onChange={(e) => set('currency', e.target.value)}
                />
              )}
            </Field>
            <Field
              label={t('admin.settings.serviceCharge')}
              hint={t('admin.settings.serviceChargeHint')}
            >
              {(id) => (
                <NumberInput
                  id={id}
                  min={0}
                  max={30}
                  decimals
                  value={form.serviceChargePercent}
                  onChange={(n) => set('serviceChargePercent', n)}
                />
              )}
            </Field>
            <Field label={t('admin.settings.publicUrl')} hint={t('admin.settings.publicUrlHint')}>
              {(id) => (
                <Input
                  id={id}
                  value={form.publicBaseUrl}
                  onChange={(e) => set('publicBaseUrl', e.target.value)}
                />
              )}
            </Field>
          </div>
        </Card>

        <VaultPinCard />

        <Card>
          <CardHeader
            title={t('admin.settings.security')}
            subtitle={t('admin.settings.securityHint')}
          />
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            {ORDER_GUARD_MODES.map((m) => (
              <label
                key={m}
                className={cn(
                  'cursor-pointer rounded-2xl border-2 p-4 transition',
                  form.orderGuardMode === m
                    ? 'border-ink bg-paper'
                    : 'border-line hover:border-ink/30',
                )}
              >
                <input
                  type="radio"
                  name="guard"
                  className="sr-only"
                  checked={form.orderGuardMode === m}
                  onChange={() => set('orderGuardMode', m)}
                />
                <p className="font-bold">{t(`admin.settings.guard.${m}.title`)}</p>
                <p className="mt-1 text-sm text-muted">{t(`admin.settings.guard.${m}.text`)}</p>
              </label>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title={t('admin.settings.timing')}
            subtitle={t('admin.settings.timingHint')}
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field
              label={t('admin.settings.lateMinutes')}
              hint={t('admin.settings.lateMinutesHint', { p: form.lateMinutes })}
            >
              {(id) => (
                <NumberInput
                  id={id}
                  min={1}
                  max={120}
                  value={form.lateMinutes}
                  onChange={(n) => set('lateMinutes', n)}
                />
              )}
            </Field>
          </div>
        </Card>

        <div>
          <Button type="submit" size="lg" variant="brand" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </>
  );
}
