import type { MenuItemDto } from '@qr-menu/shared';
import { Clock3, Minus, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { artUrl, DishImage, hashSeed } from '@/components/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { EmptyState, QuantityStepper, Skeleton } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useLocalized, useT, type TKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { useMoney } from '@/hooks/useRestaurant';
import { useMenu } from './api';
import { RestaurantInfo } from './RestaurantInfo';
import type { CartStore } from './store';

/**
 * The menu shared by ordering at the table and pre-ordering from home: a two-column grid where a
 * category tab shows only its own dishes, so guests choose with little or no scrolling.
 */
export function MenuBrowser({ cart, stickyTop = 0 }: { cart: CartStore; stickyTop?: number }) {
  const t = useT();
  const loc = useLocalized();
  const { data: categories, isLoading, isError, refetch } = useMenu();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [selected, setSelected] = useState<{ item: MenuItemDto; emoji: string } | null>(null);
  const tabsTop = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const add = cart((s) => s.add);
  const { quantityOf, addOne, removeOne } = useDishQuantities(cart);
  // Room for the floating cart button under the last row.
  const quantityTotal = cart((s) => s.lines.length);

  const tabs = (categories ?? []).filter((c) => c.items.length > 0);
  // One continuous grid: headings per category would leave a hole after every odd dish.
  const dishes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (categories ?? [])
      .filter((c) => !category || c.id === category)
      .flatMap((c) => c.items.map((item) => ({ item, emoji: item.emoji ?? c.icon })))
      .filter(
        ({ item: { name, description } }) =>
          !q || [name.uz, name.ru, name.en, loc(description)].join(' ').toLowerCase().includes(q),
      );
  }, [categories, query, category, loc]);

  const openCategory = (id: string | null) => {
    setQuery('');
    setCategory(id);
    // Show the new list from its first dish, with the tabs kept at the top of the screen.
    const top = (tabsTop.current?.getBoundingClientRect().top ?? 0) + window.scrollY - stickyTop;
    if (window.scrollY > top) window.scrollTo({ top });
  };

  // Bring the chosen tab into view by scrolling only the tab row (scrollIntoView would also nudge
  // the page up and down, which looks like the screen shaking).
  useEffect(() => {
    const nav = navRef.current;
    const tab = nav?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!nav || !tab) return;
    nav.scrollTo({
      left: tab.offsetLeft - (nav.clientWidth - tab.clientWidth) / 2,
      behavior: 'smooth',
    });
  }, [category]);

  if (isLoading) {
    return (
      <div className="px-4 pt-4">
        <Skeleton className="h-11" />
        <Skeleton className="mt-3 h-10" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      </div>
    );
  }
  if (isError) {
    return (
      <EmptyState
        icon="⚠️"
        title={t('errors.loadFailed')}
        action={<Button onClick={() => refetch()}>{t('common.retry')}</Button>}
      />
    );
  }

  return (
    <div>
      <label className="relative mx-4 mt-3 block">
        <span className="sr-only">{t('guest.menu.search')}</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCategory(null); // Search looks through the whole menu.
          }}
          placeholder={t('guest.menu.search')}
          className="h-11 w-full rounded-2xl border border-line bg-surface pr-10 pl-11 text-base placeholder:text-muted/80 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/20 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('common.clear')}
            className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted"
          >
            <X className="size-4" />
          </button>
        )}
      </label>

      <div ref={tabsTop} />
      <nav
        ref={navRef}
        style={{ top: stickyTop }}
        className="scrollbar-none sticky z-20 flex gap-2 overflow-x-auto border-b border-line/50 px-4 py-2.5 glass"
        aria-label={t('guest.menu.categories')}
      >
        <CategoryTab active={category === null} onClick={() => openCategory(null)}>
          {t('guest.menu.all')}
        </CategoryTab>
        {tabs.map((c) => (
          <CategoryTab
            key={c.id}
            icon={c.icon}
            active={category === c.id}
            onClick={() => openCategory(c.id)}
          >
            {loc(c.name)}
          </CategoryTab>
        ))}
      </nav>

      {dishes.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={t('guest.menu.nothingFound')}
          description={t('guest.menu.nothingFoundHint')}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 px-4 pt-3.5 pb-3">
          {dishes.map(({ item, emoji }) => (
            <li key={item.id}>
              <DishCard
                item={item}
                emoji={emoji}
                quantity={quantityOf(item.id)}
                onOpen={() => setSelected({ item, emoji })}
                onAdd={() => addOne(item.id)}
                onRemove={() => removeOne(item.id)}
              />
            </li>
          ))}
        </ul>
      )}
      <RestaurantInfo className={cn('mx-4 mt-3', quantityTotal > 0 ? 'mb-24' : 'mb-4')} />

      <DishSheet
        selection={selected}
        onClose={() => setSelected(null)}
        onAdd={(qty, note) => {
          if (selected) add(selected.item.id, qty, note);
          setSelected(null);
        }}
      />
    </div>
  );
}

function CategoryTab({
  active,
  icon,
  onClick,
  children,
}: {
  active: boolean;
  icon?: string;
  onClick: () => void;
  children: string;
}) {
  const art = icon ? artUrl(icon) : undefined;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold whitespace-nowrap transition-colors',
        active ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-surface text-ink-2',
      )}
    >
      {icon && <span aria-hidden>{art ? <img src={art} alt="" className="size-5" /> : icon}</span>}
      {children}
    </button>
  );
}

/** How many of each dish are in the cart, and changing that by one from a dish card. */
export function useDishQuantities(cart: CartStore) {
  const lines = cart((s) => s.lines);
  const add = cart((s) => s.add);
  const setQuantity = cart((s) => s.setQuantity);

  const quantities = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines) m.set(l.menuItemId, (m.get(l.menuItemId) ?? 0) + l.quantity);
    return m;
  }, [lines]);

  return {
    quantityOf: (itemId: string) => quantities.get(itemId) ?? 0,
    addOne: (itemId: string) => add(itemId, 1),
    removeOne: (itemId: string) => {
      const line = lines.filter((l) => l.menuItemId === itemId).at(-1);
      if (line) setQuantity(line.key, line.quantity - 1);
    },
  };
}

/** Photo with the order button on it, then name and price. Tapping elsewhere opens the details. */
export function DishCard({
  item,
  emoji,
  quantity,
  onOpen,
  onAdd,
  onRemove,
}: {
  item: MenuItemDto;
  emoji: string;
  quantity: number;
  onOpen: () => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const soldOut = !item.available;
  const name = loc(item.name);

  return (
    <div
      className={cn(
        'relative flex h-full flex-col overflow-hidden rounded-2xl border bg-surface shadow-card transition-colors',
        quantity > 0 ? 'border-brand-500' : 'border-line/70',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 z-[1] rounded-2xl"
        aria-label={name}
      />
      <div className="relative">
        <DishImage
          src={item.imageUrl}
          alt=""
          emoji={emoji}
          seed={hashSeed(item.id)}
          className={cn('aspect-[3/2] w-full', soldOut && 'opacity-50 grayscale')}
          rounded="rounded-none"
          artScale="w-[46%]"
        />
        {soldOut ? (
          <span className="absolute inset-x-2 bottom-2 rounded-full bg-ink py-1 text-center text-xs font-bold text-white">
            {t('guest.menu.soldOut')}
          </span>
        ) : (
          <div
            className={cn(
              'absolute right-2 bottom-2 z-10 flex items-center rounded-full shadow-float',
              quantity > 0 ? 'bg-surface' : 'bg-brand-600',
            )}
          >
            {quantity > 0 && (
              <>
                <button
                  type="button"
                  onClick={onRemove}
                  aria-label={t('guest.menu.removeOne', { name })}
                  className="flex size-10 items-center justify-center rounded-full text-brand-700"
                >
                  <Minus className="size-5" strokeWidth={2.75} />
                </button>
                <span className="min-w-6 text-center font-extrabold tabular" aria-live="polite">
                  {quantity}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onAdd}
              aria-label={t('guest.menu.addOne', { name })}
              className="flex size-10 items-center justify-center rounded-full bg-brand-600 text-white"
            >
              <Plus className="size-5" strokeWidth={2.75} />
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col px-2.5 pt-2 pb-2.5">
        <h3 className="line-clamp-2 text-[15px] leading-tight font-bold">{name}</h3>
        <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1">
          <span className="text-[15px] font-extrabold tracking-tight whitespace-nowrap text-brand-700 tabular">
            {money(item.price)}
          </span>
          {item.portion && (
            <span className="text-xs whitespace-nowrap text-muted">{item.portion}</span>
          )}
        </p>
      </div>
    </div>
  );
}

const QUICK_NOTES: TKey[] = [
  'guest.dish.quickNotes.noOnion',
  'guest.dish.quickNotes.lessSpicy',
  'guest.dish.quickNotes.noIce',
  'guest.dish.quickNotes.extraBread',
];

function DishSheet({
  selection,
  onClose,
  onAdd,
}: {
  selection: { item: MenuItemDto; emoji: string } | null;
  onClose: () => void;
  onAdd: (qty: number, note: string) => void;
}) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    setQty(1);
    setNote('');
  }, [selection?.item.id]);

  const item = selection?.item;
  if (!item) return null;
  const soldOut = !item.available;

  return (
    <Sheet
      open
      onClose={onClose}
      hideClose
      footer={
        soldOut ? (
          <Button block size="xl" variant="secondary" disabled>
            {t('guest.menu.soldOut')}
          </Button>
        ) : (
          <div className="flex items-center gap-3">
            <QuantityStepper
              value={qty}
              onChange={setQty}
              min={1}
              size="lg"
              labels={{ decrease: t('common.decrease'), increase: t('common.increase') }}
            />
            <Button
              size="xl"
              variant="brand"
              className="min-w-0 flex-1 flex-col gap-0 px-3 leading-tight"
              onClick={() => onAdd(qty, note)}
            >
              <span>{t('guest.dish.add')}</span>
              <span className="text-sm font-semibold text-white/85 tabular">
                {money(item.price * qty)}
              </span>
            </Button>
          </div>
        )
      }
    >
      <div className="relative -mx-5 -mt-1 sm:-mx-6">
        <DishImage
          src={item.imageUrl}
          alt={loc(item.name)}
          emoji={selection.emoji}
          seed={hashSeed(item.id)}
          className="aspect-[16/11] w-full"
          rounded="rounded-none sm:rounded-t-[1.75rem]"
          artScale="w-[46%]"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"
        >
          <X className="size-4.5" />
        </button>
      </div>
      <div className="pt-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-[26px] leading-tight font-bold tracking-tight">
            {loc(item.name)}
          </h2>
          <p className="pt-1 text-lg font-extrabold whitespace-nowrap tabular">
            {money(item.price)}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {item.portion && <Badge>{item.portion}</Badge>}
          <Badge>
            <Clock3 className="size-3" aria-hidden />
            {t('guest.menu.prepTime', { n: item.prepMinutes })}
          </Badge>
          {soldOut && <Badge tone="late">{t('guest.menu.soldOut')}</Badge>}
        </div>
        {loc(item.description) && (
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{loc(item.description)}</p>
        )}
        {!soldOut && (
          <div className="mt-5">
            <label htmlFor="dish-note" className="text-sm font-bold">
              {t('guest.dish.note')}
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_NOTES.map((k) => {
                const label = t(k);
                const active = note.toLowerCase().includes(label.toLowerCase());
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() =>
                      setNote((n) =>
                        active
                          ? n
                              .split(', ')
                              .filter((p) => p.toLowerCase() !== label.toLowerCase())
                              .join(', ')
                          : [n, label].filter(Boolean).join(', '),
                      )
                    }
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-semibold transition',
                      active
                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                        : 'border-line text-ink-2',
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <Textarea
              id="dish-note"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 200))}
              placeholder={t('guest.dish.notePlaceholder')}
              className="mt-2 min-h-16"
            />
          </div>
        )}
      </div>
    </Sheet>
  );
}
