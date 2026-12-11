import type { GuestDto } from '@qr-menu/shared';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { QuantityStepper } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney } from '@/hooks/useRestaurant';
import { useLocalized, useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useMenu } from '../../guest/api';
import { useStaffOrder } from '../api';

/** The waiter enters an order on behalf of a guest without a phone (section 6). */
export function AddOrderSheet({
  open,
  onClose,
  sessionId,
  guests,
}: {
  open: boolean;
  onClose: () => void;
  sessionId: string;
  guests: GuestDto[];
}) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const { data: categories } = useMenu();
  const place = useStaffOrder();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const [guestId, setGuestId] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (categories ?? [])
      .map((c) => ({
        ...c,
        items: c.items.filter(
          (i) => !q || [i.name.uz, i.name.ru, i.name.en].join(' ').toLowerCase().includes(q),
        ),
      }))
      .filter((c) => c.items.length);
  }, [categories, query]);

  const priceById = useMemo(
    () => new Map((categories ?? []).flatMap((c) => c.items.map((i) => [i.id, i.price] as const))),
    [categories],
  );
  const entries = Object.entries(qty).filter(([, q]) => q > 0);
  const total = entries.reduce((s, [id, q]) => s + (priceById.get(id) ?? 0) * q, 0);

  const submit = () =>
    place.mutate(
      {
        sessionId,
        input: {
          items: entries.map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
          guestId: guestId || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(t('staff.orderAdded'));
          setQty({});
          setQuery('');
          onClose();
        },
      },
    );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('staff.addOrder')}
      size="lg"
      footer={
        <div className="flex items-center gap-3">
          {guests.length > 0 && (
            <Select
              value={guestId}
              onChange={(e) => setGuestId(e.target.value)}
              className="h-12 w-40"
              aria-label={t('staff.bill.forGuest')}
            >
              <option value="">{t('staff.bill.noGuest')}</option>
              {guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </Select>
          )}
          <Button
            block
            size="lg"
            variant="brand"
            disabled={entries.length === 0}
            loading={place.isPending}
            onClick={submit}
          >
            {t('staff.sendToKitchen')} · <span className="tabular">{money(total)}</span>
          </Button>
        </div>
      }
    >
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('guest.menu.search')}
          className="h-10 w-full rounded-xl border border-line pl-9 text-sm focus:border-brand-500 focus:outline-none"
        />
      </label>
      <div className="mt-3 space-y-5">
        {filtered.map((c) => (
          <section key={c.id}>
            <h3 className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">
              {c.icon} {loc(c.name)}
            </h3>
            <ul className="divide-y divide-line/60">
              {c.items.map((i) => (
                <li
                  key={i.id}
                  className={cn('flex items-center gap-3 py-2', !i.available && 'opacity-50')}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{loc(i.name)}</p>
                    <p className="text-xs text-muted tabular">
                      {i.available ? money(i.price) : t('guest.menu.soldOut')}
                    </p>
                  </div>
                  {i.available && (
                    <QuantityStepper
                      size="sm"
                      value={qty[i.id] ?? 0}
                      onChange={(v) => setQty((s) => ({ ...s, [i.id]: v }))}
                      labels={{ decrease: t('common.decrease'), increase: t('common.increase') }}
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
