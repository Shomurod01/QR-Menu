import {
  PAYMENT_METHODS,
  formatMoney,
  type GuestBill,
  type PaymentMethod,
  type SessionDetailDto,
} from '@qr-menu/shared';
import { AlertTriangle, Printer, UserPlus, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { EmptyState, Segmented } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney, useRestaurant } from '@/hooks/useRestaurant';
import { useLocalized, useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useAddGuest, useAssignItem, useCloseSession, useRemoveGuest } from '../api';

/**
 * Bill splitting (section 6): guests are created per table, every dish is assigned to one
 * guest or shared between several, service charge is distributed proportionally.
 */
/** `readOnly` (admin floor view): the bill is shown, but guests, splitting and closing are the waiter's. */
export function BillTab({
  session,
  readOnly = false,
}: {
  session: SessionDetailDto;
  readOnly?: boolean;
}) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const addGuest = useAddGuest();
  const removeGuest = useRemoveGuest();
  const assign = useAssignItem();
  const [closeOpen, setCloseOpen] = useState(false);
  const { bill, guests } = session;
  const closed = session.status === 'CLOSED';
  const locked = closed || readOnly;

  const lines = useMemo(
    () =>
      session.orders
        .filter((o) => o.status !== 'CANCELLED')
        .flatMap((o) =>
          o.items.filter((i) => !i.cancelled).map((i) => ({ ...i, orderNumber: o.number })),
        ),
    [session.orders],
  );

  const toggle = (itemId: string, current: string[], guestId: string) => {
    const next = current.includes(guestId)
      ? current.filter((g) => g !== guestId)
      : [...current, guestId];
    assign.mutate({ itemId, guestIds: next });
  };

  if (lines.length === 0) {
    return <EmptyState icon="🧾" title={t('staff.bill.empty')} />;
  }

  return (
    <div className="space-y-4">
      {/* Guests */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-bold">
            <Users className="size-4.5" /> {t('staff.bill.guests')}
          </h3>
          {!locked && (
            <Button
              size="sm"
              variant="secondary"
              icon={<UserPlus className="size-4" />}
              loading={addGuest.isPending}
              onClick={() => addGuest.mutate(session.id)}
            >
              {t('staff.bill.addGuest')}
            </Button>
          )}
        </div>
        {guests.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t('staff.bill.noGuestsHint')}</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {guests.map((g, i) => (
              <span
                key={g.id}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full py-1 pr-1.5 pl-3 text-sm font-bold',
                  GUEST_COLORS[i % GUEST_COLORS.length],
                )}
              >
                {g.label}
                {!locked && (
                  <button
                    type="button"
                    aria-label={t('common.remove')}
                    onClick={() => removeGuest.mutate({ sessionId: session.id, guestId: g.id })}
                    className="flex size-5 items-center justify-center rounded-full bg-black/10 hover:bg-black/20"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* Item assignment */}
      {guests.length > 0 && (
        <Card className="divide-y divide-line/60">
          <div className="flex items-center justify-between px-4 py-3">
            <h3 className="font-bold">{t('staff.bill.whoAteWhat')}</h3>
            <span className="text-xs text-muted">{t('staff.bill.sharedHint')}</span>
          </div>
          {lines.map((line) => (
            <div key={line.id} className="px-4 py-3">
              <div className="flex justify-between gap-3 text-sm">
                <p>
                  <b className="tabular">{line.quantity}×</b> {loc(line.name)}
                  {line.guestIds.length > 1 && (
                    <Badge tone="lapis" className="ml-2">
                      ÷{line.guestIds.length}
                    </Badge>
                  )}
                </p>
                <span className="font-semibold tabular">
                  {money(line.unitPrice * line.quantity)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {guests.map((g, i) => {
                  const on = line.guestIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={locked || assign.isPending}
                      aria-pressed={on}
                      onClick={() => toggle(line.id, line.guestIds, g.id)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-bold transition',
                        on
                          ? cn('border-transparent', GUEST_COLORS[i % GUEST_COLORS.length])
                          : 'border-line text-muted hover:border-ink/30',
                      )}
                    >
                      {g.label}
                    </button>
                  );
                })}
                {!locked && guests.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      assign.mutate({ itemId: line.id, guestIds: guests.map((g) => g.id) })
                    }
                    className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs font-bold text-muted hover:text-ink"
                  >
                    {t('staff.bill.shareAll')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* Per-guest totals */}
      {guests.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {bill.guests.map((g, i) => (
            <GuestTotal
              key={g.guestId}
              bill={g}
              colorClass={GUEST_COLORS[i % GUEST_COLORS.length]!}
            />
          ))}
        </div>
      )}

      {guests.length > 0 && bill.unassigned.lines.length > 0 && (
        <div className="flex gap-3 rounded-2xl bg-warn-soft p-4 text-sm text-amber-900">
          <AlertTriangle className="size-5 shrink-0" />
          <p>
            {t('staff.bill.unassigned', {
              n: bill.unassigned.lines.length,
              amount: money(bill.unassigned.total),
            })}
          </p>
        </div>
      )}

      {/* Totals */}
      <Card className="p-4">
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">{t('common.subtotal')}</dt>
            <dd className="font-semibold tabular">{money(bill.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">
              {t('common.serviceCharge', { p: session.serviceChargePercent })}
            </dt>
            <dd className="font-semibold tabular">{money(bill.serviceCharge)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-lg">
            <dt className="font-bold">{t('common.total')}</dt>
            <dd className="font-extrabold tabular">{money(bill.total)}</dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <PrintButtons session={session} />
          {!locked && (
            <Button className="ml-auto" variant="brand" onClick={() => setCloseOpen(true)}>
              {t('staff.bill.close')}
            </Button>
          )}
        </div>
        {closed && session.payments.length > 0 && (
          <div className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
            {session.payments.map((p) => (
              <p key={p.id} className="flex justify-between">
                <span className="text-muted">
                  {t(`payment.${p.method}`)}
                  {p.guestId && ` · ${guests.find((g) => g.id === p.guestId)?.label ?? ''}`}
                </span>
                <span className="font-semibold tabular">{money(p.amount)}</span>
              </p>
            ))}
          </div>
        )}
      </Card>

      <CloseBillSheet open={closeOpen} onClose={() => setCloseOpen(false)} session={session} />
    </div>
  );
}

export const GUEST_COLORS = [
  'bg-brand-100 text-brand-700',
  'bg-lapis-100 text-lapis-700',
  'bg-emerald-100 text-emerald-800',
  'bg-violet-100 text-violet-800',
  'bg-amber-100 text-amber-900',
  'bg-pink-100 text-pink-800',
];

function GuestTotal({ bill, colorClass }: { bill: GuestBill; colorClass: string }) {
  const t = useT();
  const money = useMoney();
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className={cn('rounded-full px-2.5 py-0.5 text-sm font-bold', colorClass)}>
          {bill.label}
        </span>
        <span className="text-lg font-extrabold tabular">{money(bill.total)}</span>
      </div>
      <ul className="mt-2 space-y-0.5 text-xs text-muted">
        {bill.lines.map((l) => (
          <li key={l.lineId} className="flex justify-between gap-2">
            <span className="truncate">
              {l.quantity}× {l.name}
              {l.sharedBetween > 1 && ` (÷${l.sharedBetween})`}
            </span>
            <span className="tabular">{money(l.amount)}</span>
          </li>
        ))}
        {bill.serviceCharge > 0 && (
          <li className="flex justify-between gap-2">
            <span>{t('staff.bill.service')}</span>
            <span className="tabular">{money(bill.serviceCharge)}</span>
          </li>
        )}
      </ul>
    </Card>
  );
}

type PayRow = {
  key: string;
  label: string;
  guestId?: string;
  amount: number;
  method: PaymentMethod;
};

export function CloseBillSheet({
  open,
  onClose,
  session,
}: {
  open: boolean;
  onClose: () => void;
  session: SessionDetailDto;
}) {
  const t = useT();
  const money = useMoney();
  const close = useCloseSession();
  const hasSplit = session.guests.length > 0;
  const [mode, setMode] = useState<'single' | 'split'>(hasSplit ? 'split' : 'single');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [rows, setRows] = useState<PayRow[]>([]);

  const splitRows = useMemo<PayRow[]>(() => {
    const r: PayRow[] = session.bill.guests.map((g) => ({
      key: g.guestId,
      label: g.label,
      guestId: g.guestId,
      amount: g.total,
      method: 'CASH',
    }));
    if (session.bill.unassigned.total > 0)
      r.push({
        key: 'unassigned',
        label: t('staff.bill.unassignedLabel'),
        amount: session.bill.unassigned.total,
        method: 'CASH',
      });
    return r;
  }, [session.bill, t]);

  const effectiveRows = rows.length ? rows : splitRows;
  const paid = mode === 'single' ? session.total : effectiveRows.reduce((s, r) => s + r.amount, 0);
  const activeOrders = session.orders.filter((o) =>
    ['NEW', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.status),
  ).length;

  const submit = () => {
    const payments =
      mode === 'single'
        ? [{ method, amount: session.total }]
        : effectiveRows
            .filter((r) => r.amount > 0)
            .map((r) => ({ method: r.method, amount: r.amount, guestId: r.guestId }));
    close.mutate(
      { sessionId: session.id, input: { payments } },
      {
        onSuccess: () => {
          toast.success(t('staff.freeTableDone', { n: session.table.number }));
          onClose();
        },
      },
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('staff.bill.close')}
      description={t('common.tableN', { n: session.table.number })}
      footer={
        <Button
          block
          size="lg"
          variant="brand"
          loading={close.isPending}
          disabled={paid < session.total || activeOrders > 0}
          onClick={submit}
        >
          {t('staff.bill.confirmPaid', { amount: money(paid) })}
        </Button>
      }
    >
      {activeOrders > 0 && (
        <p className="mb-4 flex gap-2 rounded-xl bg-warn-soft p-3 text-sm text-amber-900">
          <AlertTriangle className="size-4.5 shrink-0" />
          {t('errors.ACTIVE_ORDERS')}
        </p>
      )}
      {hasSplit && (
        <Segmented
          className="mb-4 w-full [&>button]:flex-1"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'split', label: t('staff.bill.perGuest') },
            { value: 'single', label: t('staff.bill.single') },
          ]}
        />
      )}
      {mode === 'single' ? (
        <div className="space-y-4">
          <p className="text-center text-3xl font-extrabold tabular">{money(session.total)}</p>
          <MethodPicker value={method} onChange={setMethod} />
        </div>
      ) : (
        <ul className="space-y-3">
          {effectiveRows.map((r, idx) => (
            <li key={r.key} className="rounded-2xl border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{r.label}</span>
                <Input
                  type="number"
                  min={0}
                  value={r.amount}
                  onChange={(e) => {
                    const next = [...effectiveRows];
                    next[idx] = { ...r, amount: Math.max(0, Math.round(Number(e.target.value))) };
                    setRows(next);
                  }}
                  className="h-9 w-36 text-right font-bold tabular"
                  aria-label={t('staff.bill.amount')}
                />
              </div>
              <div className="mt-2">
                <MethodPicker
                  compact
                  value={r.method}
                  onChange={(m) => {
                    const next = [...effectiveRows];
                    next[idx] = { ...r, method: m };
                    setRows(next);
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p
        className={cn(
          'mt-4 text-center text-sm',
          paid < session.total ? 'text-rose-700' : 'text-muted',
        )}
      >
        {t('staff.bill.paidOf', { paid: money(paid), total: money(session.total) })}
      </p>
    </Sheet>
  );
}

function MethodPicker({
  value,
  onChange,
  compact,
}: {
  value: PaymentMethod;
  onChange: (m: PaymentMethod) => void;
  compact?: boolean;
}) {
  const t = useT();
  const icons: Record<PaymentMethod, string> = { CASH: '💵', CARD: '💳', ONLINE: '📱' };
  return compact ? (
    <Select
      value={value}
      onChange={(e) => onChange(e.target.value as PaymentMethod)}
      className="h-9 text-sm"
    >
      {PAYMENT_METHODS.map((m) => (
        <option key={m} value={m}>
          {icons[m]} {t(`payment.${m}`)}
        </option>
      ))}
    </Select>
  ) : (
    <div className="grid grid-cols-3 gap-2">
      {PAYMENT_METHODS.map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          aria-pressed={value === m}
          className={cn(
            'flex flex-col items-center gap-1 rounded-2xl border-2 py-3 text-sm font-bold transition',
            value === m ? 'border-brand-600 bg-brand-600 text-white' : 'border-line',
          )}
        >
          <span className="text-2xl">{icons[m]}</span>
          {t(`payment.${m}`)}
        </button>
      ))}
    </div>
  );
}

/** Prints a combined receipt or one receipt per guest in a minimal printable window. */
function PrintButtons({ session }: { session: SessionDetailDto }) {
  const t = useT();
  const loc = useLocalized();
  const { data: restaurant } = useRestaurant();
  const currency = restaurant?.currency ?? "so'm";
  const m = (n: number) => formatMoney(n, currency);

  const print = (perGuest: boolean) => {
    const esc = (s: string) =>
      s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const header = `<h1>${esc(restaurant?.name ?? '')}</h1><p>${esc(t('common.tableN', { n: session.table.number }))} · ${new Date().toLocaleString()}</p>`;
    const row = (l: string, r: string, bold = false) =>
      `<div class="row${bold ? ' b' : ''}"><span>${esc(l)}</span><span>${esc(r)}</span></div>`;
    let body = '';
    if (perGuest && session.bill.guests.length) {
      body = session.bill.guests
        .map(
          (g) =>
            `<section>${header}<h2>${esc(g.label)}</h2>${g.lines
              .map((l) =>
                row(
                  `${l.quantity}× ${l.name}${l.sharedBetween > 1 ? ` ÷${l.sharedBetween}` : ''}`,
                  m(l.amount),
                ),
              )
              .join(
                '',
              )}${row(t('staff.bill.service'), m(g.serviceCharge))}${row(t('common.total'), m(g.total), true)}</section>`,
        )
        .join('');
    } else {
      const items = session.orders
        .filter((o) => o.status !== 'CANCELLED')
        .flatMap((o) => o.items.filter((i) => !i.cancelled))
        .map((i) => row(`${i.quantity}× ${loc(i.name)}`, m(i.unitPrice * i.quantity)))
        .join('');
      body = `<section>${header}${items}${row(t('common.subtotal'), m(session.subtotal))}${row(t('common.serviceCharge', { p: session.serviceChargePercent }), m(session.serviceCharge))}${row(t('common.total'), m(session.total), true)}</section>`;
    }
    const w = window.open('', '_blank', 'width=420,height=640');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt</title><style>
      body{font-family:ui-monospace,Menlo,monospace;font-size:13px;width:72mm;margin:0 auto;padding:8px}
      h1{font-size:16px;text-align:center;margin:4px 0}h2{font-size:14px;margin:10px 0 6px;border-top:1px dashed #000;padding-top:6px}
      p{text-align:center;margin:0 0 8px}.row{display:flex;justify-content:space-between;gap:8px;margin:3px 0}.b{font-weight:bold;border-top:1px dashed #000;padding-top:4px}
      section{page-break-after:always;padding-bottom:16px}
    </style></head><body>${body}<script>window.onload=()=>{window.print();}</script></body></html>`);
    w.document.close();
  };

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        icon={<Printer className="size-4" />}
        onClick={() => print(false)}
      >
        {t('staff.bill.printCommon')}
      </Button>
      {session.guests.length > 0 && (
        <Button
          variant="secondary"
          size="sm"
          icon={<Printer className="size-4" />}
          onClick={() => print(true)}
        >
          {t('staff.bill.printPerGuest')}
        </Button>
      )}
    </>
  );
}
