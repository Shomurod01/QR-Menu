import type { PreOrderDto, TableRefDto } from '@qr-menu/shared';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  ChefHat,
  Copy,
  QrCode,
  ShoppingBag,
  Users,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/domain';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { EmptyState, PageLoader } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney, useRestaurant } from '@/hooks/useRestaurant';
import { useLocalized, useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { api } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { CartBar, CartSheet } from './Cart';
import { MenuBrowser } from './MenuBrowser';
import { RecommendationsSheet, useCartSteps } from './Recommendations';
import { useGuestStore, usePreorderCart } from './store';
import { formatTime, useFormatDate } from '@/lib/dates';

function defaultArrival(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Section 5.4: browse the menu and order before arriving. */
export function PreorderPage() {
  const t = useT();
  const { data: restaurant } = useRestaurant();
  const steps = useCartSteps(usePreorderCart);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  return (
    <div className="mx-auto min-h-dvh max-w-xl bg-paper pb-4">
      <header className="sticky top-0 z-30 flex h-16 box-content safe-top items-center justify-between gap-3 border-b border-line/60 bg-paper px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <ArrowLeft className="size-5 shrink-0" aria-hidden />
          <span className="truncate font-display text-lg font-bold tracking-tight">
            {restaurant?.name}
          </span>
        </Link>
        <LanguageSwitcher />
      </header>
      <div className="px-4 pt-4">
        <div className="relative overflow-hidden rounded-[1.5rem] bg-mesh p-5 text-white shadow-float">
          <div
            className="absolute -top-10 -right-10 size-40 rounded-full bg-brand-500/30 blur-2xl"
            aria-hidden
          />
          <Badge tone="brand" className="bg-white text-brand-700 ring-white">
            <CalendarClock className="size-3" />
            {t('preorder.badge')}
          </Badge>
          <h1 className="mt-3 font-display text-[26px] leading-tight font-bold tracking-tight">
            {t('preorder.heroTitle')}
          </h1>
          <p className="mt-1.5 text-sm text-white/70">{t('preorder.heroText')}</p>
        </div>
      </div>
      <MenuBrowser cart={usePreorderCart} stickyTop={64} />
      <CartBar
        cart={usePreorderCart}
        onOpen={steps.open}
        className="bottom-[max(1rem,env(safe-area-inset-bottom))]"
      />
      <RecommendationsSheet
        cart={usePreorderCart}
        open={steps.step === 'recommend'}
        suggestions={steps.suggestions}
        onClose={steps.close}
        onContinue={steps.showCart}
      />
      <CartSheet
        cart={usePreorderCart}
        open={steps.step === 'cart'}
        onClose={steps.close}
        serviceChargePercent={restaurant?.serviceChargePercent ?? 0}
        title={t('preorder.cartTitle')}
        footer={({ hasUnavailable }) => (
          <Button
            block
            size="xl"
            variant="brand"
            disabled={hasUnavailable}
            onClick={() => {
              steps.close();
              setCheckoutOpen(true);
            }}
          >
            {t('preorder.continue')}
          </Button>
        )}
      />
      <CheckoutSheet open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
    </div>
  );
}

function CheckoutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const errorMessage = useErrorMessage();
  const lines = usePreorderCart((s) => s.lines);
  const clear = usePreorderCart((s) => s.clear);
  const remember = useGuestStore((s) => s.rememberPreorder);
  const { data: tables } = useQuery({
    queryKey: ['tables', 'public'],
    queryFn: () => api.get<TableRefDto[]>('/public/tables'),
    enabled: open,
  });
  const [form, setForm] = useState({
    customerName: '',
    phone: '+998 ',
    partySize: 2,
    takeaway: false,
    arrival: defaultArrival(),
    tableId: '',
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post<PreOrderDto>('/public/preorders', {
        customerName: form.customerName,
        phone: form.phone,
        partySize: form.partySize,
        takeaway: form.takeaway,
        arrivalAt: new Date(form.arrival).toISOString(),
        tableId: (!form.takeaway && form.tableId) || undefined,
        note: form.note || undefined,
        items: lines.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          note: l.note || undefined,
        })),
      });
      remember(res.code);
      clear();
      onClose();
      navigate(`/preorder/${res.code}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('preorder.checkoutTitle')}
      description={t('preorder.checkoutSubtitle')}
      footer={
        <Button
          block
          size="xl"
          variant="brand"
          type="submit"
          form="preorder-form"
          loading={submitting}
        >
          {t('preorder.submit')}
        </Button>
      }
    >
      <form id="preorder-form" onSubmit={submit} className="grid gap-4 pb-2">
        <div
          role="radiogroup"
          aria-label={t('preorder.typeLabel')}
          className="grid grid-cols-2 gap-2"
        >
          {([false, true] as const).map((takeaway) => {
            const on = form.takeaway === takeaway;
            const Icon = takeaway ? ShoppingBag : UtensilsCrossed;
            return (
              <button
                key={String(takeaway)}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set('takeaway', takeaway)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl border-2 px-3 py-3 text-sm font-bold transition',
                  on ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line text-ink-2',
                )}
              >
                <Icon className="size-5" />
                {t(takeaway ? 'preorder.takeaway' : 'preorder.dineIn')}
              </button>
            );
          })}
        </div>
        <Field label={t('preorder.name')}>
          {(id) => (
            <Input
              id={id}
              required
              minLength={2}
              autoComplete="name"
              value={form.customerName}
              onChange={(e) => set('customerName', e.target.value)}
            />
          )}
        </Field>
        <Field label={t('preorder.phone')}>
          {(id) => (
            <Input
              id={id}
              required
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
            />
          )}
        </Field>
        <div className={cn('grid gap-3', !form.takeaway && 'grid-cols-2')}>
          <Field label={t(form.takeaway ? 'preorder.pickupAt' : 'preorder.arrival')}>
            {(id) => (
              <Input
                id={id}
                required
                type="datetime-local"
                value={form.arrival}
                onChange={(e) => set('arrival', e.target.value)}
              />
            )}
          </Field>
          {!form.takeaway && (
            <Field label={t('preorder.partySize')}>
              {(id) => (
                <Input
                  id={id}
                  required
                  type="number"
                  min={1}
                  max={100}
                  value={form.partySize}
                  onChange={(e) => set('partySize', Number(e.target.value))}
                />
              )}
            </Field>
          )}
        </div>
        {!form.takeaway && (
          <Field label={t('preorder.table')} hint={t('preorder.tableHint')}>
            {(id) => (
              <Select id={id} value={form.tableId} onChange={(e) => set('tableId', e.target.value)}>
                <option value="">{t('preorder.anyTable')}</option>
                {tables?.map((tb) => (
                  <option key={tb.id} value={tb.id}>
                    {t('common.tableN', { n: tb.number })} · {tb.zone} ·{' '}
                    {t('preorder.seats', { n: tb.seats })}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label={t('preorder.note')}>
          {(id) => (
            <Textarea
              id={id}
              rows={2}
              maxLength={200}
              value={form.note}
              onChange={(e) => set('note', e.target.value)}
              placeholder={t('preorder.notePlaceholder')}
            />
          )}
        </Field>
      </form>
    </Sheet>
  );
}

const PREORDER_TONE: Record<PreOrderDto['status'], Tone> = {
  PENDING: 'brand',
  CONFIRMED: 'ok',
  SEATED: 'lapis',
  CANCELLED: 'late',
};

export function PreorderStatusPage() {
  const { code = '' } = useParams();
  const fmtDate = useFormatDate();
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['preorders', 'public', code],
    queryFn: () => api.get<PreOrderDto>(`/public/preorders/${code}`),
    // Close to live: the guest watches the kitchen's progress.
    refetchInterval: 8_000,
  });
  const arrival = useMemo(() => (data ? new Date(data.arrivalAt) : null), [data]);

  if (isLoading) return <PageLoader />;
  if (isError || !data || !arrival) {
    return (
      <EmptyState
        className="pt-24"
        icon="🔎"
        title={t('errors.PREORDER_NOT_FOUND')}
        action={
          <Link to="/preorder">
            <Button>{t('preorder.new')}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto min-h-dvh max-w-xl bg-paper px-4 pt-6 pb-12">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
          <ArrowLeft className="size-4" />
          {t('common.home')}
        </Link>
        <LanguageSwitcher />
      </div>

      <div className="mt-8 text-center">
        {data.status === 'CANCELLED' ? (
          <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-late-soft text-rose-700">
            <XCircle className="size-8" />
          </div>
        ) : (
          <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-ok-soft text-emerald-700">
            <CheckCircle2 className="size-8" />
          </div>
        )}
        <h1 className="mt-4 font-display text-[28px] font-bold tracking-tight">
          {t(data.status === 'CANCELLED' ? 'preorder.rejectedShort' : 'preorder.doneTitle')}
        </h1>
        {data.status !== 'CANCELLED' && <p className="mt-1 text-muted">{t('preorder.doneText')}</p>}
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(data.code);
            toast.success(t('common.copied'));
          }}
          className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-dashed border-ink/30 bg-surface px-5 py-3 font-mono text-2xl font-bold tracking-[0.3em]"
        >
          {data.code}
          <Copy className="size-4 text-muted" />
        </button>
        <div className="mt-3">
          <Badge tone={PREORDER_TONE[data.status]} dot>
            {data.order.takeaway && data.status === 'SEATED'
              ? t('admin.preorders.pickedUp')
              : t(`status.preorder.${data.status}`)}
          </Badge>
        </div>
      </div>

      {data.status === 'CANCELLED' ? (
        <Card className="mt-8 border-late/40 bg-late-soft p-5">
          <p className="font-display text-lg font-bold text-rose-800">
            {t('preorder.rejectedTitle')}
          </p>
          {data.order.cancelReason && (
            <p className="mt-1 text-[15px] text-rose-900">
              {t('preorder.rejectedReason')}: {data.order.cancelReason}
            </p>
          )}
          <p className="mt-2 text-sm text-rose-900/80">{t('preorder.rejectedHint')}</p>
        </Card>
      ) : (
        <KitchenProgress order={data.order} />
      )}

      <Card className="mt-5 divide-y divide-line/60">
        <div className="grid grid-cols-2 gap-4 p-5 text-sm">
          <div className="col-span-2">
            <p className="text-muted">{t('preorder.typeLabel')}</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 font-bold">
              {data.order.takeaway ? (
                <ShoppingBag className="size-4" />
              ) : (
                <UtensilsCrossed className="size-4" />
              )}
              {t(data.order.takeaway ? 'preorder.takeaway' : 'preorder.dineIn')}
            </p>
          </div>
          <div>
            <p className="text-muted">
              {t(data.order.takeaway ? 'preorder.pickupAt' : 'preorder.arrival')}
            </p>
            <p className="mt-0.5 font-bold">
              {fmtDate(arrival, 'short')}, {formatTime(arrival)}
            </p>
          </div>
          {!data.order.takeaway && (
            <>
              <div>
                <p className="text-muted">{t('preorder.partySize')}</p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-bold">
                  <Users className="size-4" /> {data.partySize}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-muted">{t('preorder.table')}</p>
                <p className="mt-0.5 font-bold">
                  {data.table
                    ? `${t('common.tableN', { n: data.table.number })} · ${data.table.zone}`
                    : t('preorder.anyTable')}
                </p>
              </div>
            </>
          )}
        </div>
        <ul className="px-5 py-2">
          {data.order.items.map((i) => (
            <li key={i.id} className="flex justify-between py-2 text-sm">
              <span>
                <b className="tabular">{i.quantity}×</b> {loc(i.name)}
              </span>
              <span className="font-semibold tabular">{money(i.unitPrice * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between px-5 py-4">
          <span className="font-bold">{t('common.subtotal')}</span>
          <span className="font-extrabold tabular">{money(data.order.total)}</span>
        </div>
      </Card>

      <div className="mt-5 flex gap-3 rounded-2xl bg-lapis-50 p-4 text-sm text-lapis-700">
        <QrCode className="size-5 shrink-0" />
        <p>{t('preorder.scanHint')}</p>
      </div>
    </div>
  );
}

/** Where the kitchen is with this pre-order: accepted → cooking → ready → handed over. */
function KitchenProgress({ order }: { order: PreOrderDto['order'] }) {
  const t = useT();
  const rank: Record<PreOrderDto['order']['status'], number> = {
    NEW: 0,
    ACCEPTED: 1,
    PREPARING: 2,
    READY: 3,
    DELIVERED: 4,
    PAID: 4,
    CANCELLED: -1,
  };
  const at = rank[order.status];
  const steps = [
    { key: 'preorder.progress.accepted', icon: Check },
    { key: 'preorder.progress.preparing', icon: ChefHat },
    {
      key: order.takeaway ? 'preorder.progress.readyPickup' : 'preorder.progress.ready',
      icon: CheckCircle2,
    },
  ] as const;
  const headline =
    at <= 0
      ? 'preorder.progress.waiting'
      : at === 1
        ? 'preorder.progress.acceptedText'
        : at === 2
          ? 'preorder.progress.preparingText'
          : at === 3
            ? order.takeaway
              ? 'preorder.progress.readyPickupText'
              : 'preorder.progress.readyText'
            : 'preorder.progress.doneText';

  return (
    <Card className={cn('mt-8 p-5', at === 3 && 'ring-2 ring-emerald-400')}>
      <p className="text-sm text-muted">{t('preorder.progress.title')}</p>
      <p className={cn('mt-0.5 font-display text-lg font-bold', at === 3 && 'text-emerald-700')}>
        {t(headline)}
      </p>
      <ol className="mt-4 grid grid-cols-3 gap-2">
        {steps.map(({ key, icon: Icon }, i) => {
          const done = at > i + 1 || (at >= 3 && i === 2);
          const current = at === i + 1 && !done;
          return (
            <li key={key} className="flex flex-col items-center gap-1.5 text-center">
              <span
                className={cn(
                  'flex size-10 items-center justify-center rounded-full transition',
                  done && 'bg-emerald-500 text-white',
                  current &&
                    'bg-brand-500 text-white ring-4 ring-brand-100 motion-safe:animate-pulse',
                  !done && !current && 'bg-line/60 text-muted',
                )}
              >
                <Icon className="size-5" />
              </span>
              <span
                className={cn('text-xs font-semibold', done || current ? 'text-ink' : 'text-muted')}
              >
                {t(key)}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
