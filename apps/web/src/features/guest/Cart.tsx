import { calcServiceCharge } from '@qr-menu/shared';
import { MessageSquareText, ShoppingBag, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { DishImage, hashSeed } from '@/components/domain';
import { Input } from '@/components/ui/Field';
import { EmptyState, QuantityStepper } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney } from '@/hooks/useRestaurant';
import { useLocalized, useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useMenu } from './api';
import type { CartStore } from './store';

export function useCartTotals(cart: CartStore) {
  const lines = cart((s) => s.lines);
  const { itemsById } = useMenu();
  const resolved = lines
    .map((l) => ({ line: l, item: itemsById.get(l.menuItemId) }))
    .filter((x): x is { line: typeof x.line; item: NonNullable<typeof x.item> } => !!x.item);
  const count = resolved.reduce((s, x) => s + x.line.quantity, 0);
  const subtotal = resolved.reduce((s, x) => s + x.line.quantity * x.item.price, 0);
  const unavailable = resolved.filter((x) => !x.item.available);
  return { resolved, count, subtotal, unavailable };
}

/** Floating "cart" pill above the bottom navigation. */
export function CartBar({
  cart,
  onOpen,
  className,
}: {
  cart: CartStore;
  onOpen: () => void;
  className?: string;
}) {
  const t = useT();
  const money = useMoney();
  const { count, subtotal } = useCartTotals(cart);
  if (count === 0) return null;
  return (
    <div className={cn('pointer-events-none fixed inset-x-0 z-30 px-4', className)}>
      <button
        type="button"
        onClick={onOpen}
        className="pointer-events-auto mx-auto flex h-15 w-full max-w-sm items-center gap-3 rounded-[1.4rem] bg-brand-grad pr-5 pl-2 text-white shadow-glow ring-2 ring-white transition active:scale-[0.98] animate-slide-up"
      >
        <span className="relative flex size-11 items-center justify-center rounded-2xl bg-white/20">
          <ShoppingBag className="size-5" aria-hidden />
          <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-brand-600 tabular">
            {count}
          </span>
        </span>
        <span className="font-bold">{t('guest.cart.view')}</span>
        <span className="ml-auto font-extrabold tabular">{money(subtotal)}</span>
      </button>
    </div>
  );
}

export function CartSheet({
  cart,
  open,
  onClose,
  serviceChargePercent,
  footer,
  title,
}: {
  cart: CartStore;
  open: boolean;
  onClose: () => void;
  serviceChargePercent: number;
  /** Checkout action(s); receives the computed totals. */
  footer: (totals: { subtotal: number; total: number; hasUnavailable: boolean }) => ReactNode;
  title?: string;
}) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const setQuantity = cart((s) => s.setQuantity);
  const setNote = cart((s) => s.setNote);
  const clear = cart((s) => s.clear);
  const { resolved, subtotal, unavailable } = useCartTotals(cart);
  const [editing, setEditing] = useState<string | null>(null);
  const service = calcServiceCharge(subtotal, serviceChargePercent);
  const total = subtotal + service;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title ?? t('guest.cart.title')}
      footer={
        resolved.length > 0
          ? footer({ subtotal, total, hasUnavailable: unavailable.length > 0 })
          : undefined
      }
    >
      {resolved.length === 0 ? (
        <EmptyState
          icon="🛒"
          title={t('guest.cart.empty')}
          description={t('guest.cart.emptyHint')}
        />
      ) : (
        <>
          <ul className="divide-y divide-line/70">
            {resolved.map(({ line, item }) => (
              <li key={line.key} className="py-3.5">
                <div className="flex gap-3">
                  <DishImage
                    src={item.imageUrl}
                    alt={loc(item.name)}
                    emoji={item.emoji}
                    seed={hashSeed(item.id)}
                    className="size-16"
                    rounded="rounded-2xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="leading-snug font-bold">{loc(item.name)}</p>
                      <p className="font-bold whitespace-nowrap tabular">
                        {money(item.price * line.quantity)}
                      </p>
                    </div>
                    {!item.available && (
                      <p className="text-xs font-semibold text-rose-700">
                        {t('guest.cart.nowSoldOut')}
                      </p>
                    )}
                    {editing === line.key ? (
                      <Input
                        autoFocus
                        defaultValue={line.note}
                        maxLength={200}
                        placeholder={t('guest.dish.notePlaceholder')}
                        className="mt-1.5 h-9 text-sm"
                        onBlur={(e) => {
                          setNote(line.key, e.target.value);
                          setEditing(null);
                        }}
                        onKeyDown={(e) =>
                          e.key === 'Enter' && (e.target as HTMLInputElement).blur()
                        }
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditing(line.key)}
                        className="mt-0.5 inline-flex items-center gap-1 text-left text-xs font-semibold text-muted hover:text-ink"
                      >
                        <MessageSquareText className="size-3.5 shrink-0" aria-hidden />
                        {line.note || t('guest.cart.addNote')}
                      </button>
                    )}
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs text-muted tabular">{money(item.price)}</span>
                      <QuantityStepper
                        value={line.quantity}
                        onChange={(q) => setQuantity(line.key, q)}
                        size="sm"
                        labels={{ decrease: t('common.decrease'), increase: t('common.increase') }}
                      />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={clear}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-rose-700"
          >
            <Trash2 className="size-3.5" aria-hidden />
            {t('guest.cart.clear')}
          </button>
          <dl className="mt-4 space-y-1.5 rounded-3xl border border-line bg-paper-2/60 p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('common.subtotal')}</dt>
              <dd className="font-semibold tabular">{money(subtotal)}</dd>
            </div>
            {serviceChargePercent > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">
                  {t('common.serviceCharge', { p: serviceChargePercent })}
                </dt>
                <dd className="font-semibold tabular">{money(service)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base">
              <dt className="font-bold">{t('common.total')}</dt>
              <dd className="font-extrabold tabular">{money(total)}</dd>
            </div>
          </dl>
        </>
      )}
    </Sheet>
  );
}
