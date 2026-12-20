import type { MenuItemDto } from '@qr-menu/shared';
import { ArrowLeft, ArrowRight, Clock3, Minus, Plus, Search, X } from 'lucide-react';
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
      .filter((c) => q.length > 0 || !category || c.id === category)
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

  const current = tabs.find((c) => c.id === category);
  const searching = query.trim().length > 0;
  const searchBox = (
    <label className="relative mx-4 block">
      <span className="sr-only">{t('guest.menu.search')}</span>
      <Search
        className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('guest.menu.search')}
        className="h-11 w-full rounded-full border border-line bg-surface pr-10 pl-11 text-base placeholder:text-muted/80 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 focus:outline-none"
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
  );

  // First screen: the categories as big cards, like a printed menu's contents page.
  if (!category && !searching) {
    return (
      <div className="pb-4">
        <div className="relative px-4 pt-6 pb-4">
          <Rosette className="pointer-events-none absolute top-3 right-3 size-20 opacity-25" />
          <h1 className="font-serif text-[32px] leading-[1.05] font-semibold tracking-tight">
            {t('guest.menu.chooseCategory')}
          </h1>
          <p className="mt-1.5 text-sm text-muted">{t('guest.menu.chooseCategoryHint')}</p>
        </div>
        {searchBox}
        <ul className="grid grid-cols-2 gap-3 px-4 pt-4">
          {tabs.map((c, i) => (
            <li key={c.id}>
              <CategoryCard
                name={loc(c.name)}
                icon={c.icon}
                count={c.items.length}
                tone={i % CATEGORY_TONES.length}
                onClick={() => openCategory(c.id)}
              />
            </li>
          ))}
        </ul>
        <RestaurantInfo className={cn('mx-4 mt-5', quantityTotal > 0 ? 'mb-24' : 'mb-4')} />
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

  return (
    <div>
      <div ref={tabsTop} />
      <nav
        ref={navRef}
        style={{ top: `calc(${stickyTop}px + env(safe-area-inset-top))` }}
        className="scrollbar-none sticky z-20 flex items-center gap-2 overflow-x-auto border-b border-line/60 bg-paper px-4 py-2.5"
        aria-label={t('guest.menu.categories')}
      >
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setCategory(null);
            window.scrollTo({ top: 0 });
          }}
          aria-label={t('guest.menu.allCategories')}
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          <ArrowLeft className="size-5" />
        </button>
        {tabs.map((c) => (
          <CategoryTab
            key={c.id}
            icon={c.icon}
            active={category === c.id && !searching}
            onClick={() => openCategory(c.id)}
          >
            {loc(c.name)}
          </CategoryTab>
        ))}
      </nav>

      <div className="relative px-4 pt-5 pb-3">
        <Rosette className="pointer-events-none absolute top-2 right-3 size-16 opacity-25" />
        <h1 className="font-serif text-[30px] leading-[1.05] font-semibold tracking-tight">
          {searching ? t('guest.menu.searchResults') : current ? loc(current.name) : ''}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {t('guest.menu.dishesCount', { n: dishes.length })}
        </p>
      </div>
      {searchBox}

      {dishes.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={t('guest.menu.nothingFound')}
          description={t('guest.menu.nothingFoundHint')}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 px-4 pt-4 pb-3">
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

/** Colours of the category cards, in turn: teal, pomegranate, gold, night. */
const CATEGORY_TONES = [
  'bg-brand-600 text-white',
  'bg-anor-500 text-white',
  'bg-zar text-tun',
  'bg-tun text-white',
  'bg-brand-700 text-white',
  'bg-[#b5683a] text-white',
];

function CategoryCard({
  name,
  icon,
  count,
  tone,
  onClick,
}: {
  name: string;
  icon?: string;
  count: number;
  tone: number;
  onClick: () => void;
}) {
  const t = useT();
  const art = icon ? artUrl(icon) : undefined;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'relative flex h-44 w-full flex-col overflow-hidden rounded-3xl p-3.5 text-left shadow-card transition',
        CATEGORY_TONES[tone],
      )}
    >
      <span className="pointer-events-none absolute inset-0 bg-ornament opacity-70" aria-hidden />
      <span className="relative font-serif text-[19px] leading-tight font-semibold">{name}</span>
      <span className="relative mt-0.5 text-xs font-semibold opacity-80">
        {t('guest.menu.dishesCount', { n: count })}
      </span>
      <span
        className="pointer-events-none absolute -right-3 -bottom-3 flex size-28 items-center justify-center"
        aria-hidden
      >
        {art ? (
          <img src={art} alt="" className="size-24 drop-shadow-[0_10px_14px_rgb(0_0_0/0.3)]" />
        ) : (
          <span className="text-6xl">{icon}</span>
        )}
      </span>
      <span className="relative mt-auto flex size-9 items-center justify-center rounded-full bg-white/90 text-tun">
        <ArrowRight className="size-4.5" />
      </span>
    </button>
  );
}

/** Suzani flower: twelve petals around a teal heart, from the brand book. */
export function Rosette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <g fill="#C9A14A">
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse key={i} cx="50" cy="24" rx="7" ry="18" transform={`rotate(${i * 30} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="20" fill="#0F5E63" />
      <g fill="#F0EEE9">
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse
            key={i}
            cx="50"
            cy="36"
            rx="4"
            ry="10"
            transform={`rotate(${15 + i * 30} 50 50)`}
          />
        ))}
      </g>
      <circle cx="50" cy="50" r="7" fill="#C9A14A" />
    </svg>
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
        active ? 'border-tun bg-tun text-white' : 'border-line bg-surface text-ink-2',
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
        'relative flex h-full flex-col rounded-3xl border bg-surface p-1.5 shadow-card transition-colors',
        quantity > 0 ? 'border-brand-500' : 'border-transparent',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 z-[1] rounded-3xl"
        aria-label={name}
      />
      <div className="relative">
        <DishImage
          src={item.imageUrl}
          alt=""
          emoji={emoji}
          seed={hashSeed(item.id)}
          className={cn('aspect-square w-full', soldOut && 'opacity-50 grayscale')}
          rounded="rounded-[1.25rem]"
          artScale="w-[58%]"
        />
        {soldOut && (
          <span className="absolute inset-x-2 bottom-2 rounded-full bg-tun py-1 text-center text-xs font-bold text-white">
            {t('guest.menu.soldOut')}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-1.5 pt-2.5 pb-1">
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold">{name}</h3>
        {item.portion && <p className="mt-0.5 text-xs text-muted">{item.portion}</p>}
        <div
          className={cn(
            'mt-auto flex items-center justify-between gap-1 pt-2',
            // In the cart: the price on its own line, the − n + control full width under it.
            quantity > 0 && 'flex-wrap',
          )}
        >
          <span className="text-[15px] font-bold tracking-tight whitespace-nowrap tabular">
            {money(item.price)}
          </span>
          {!soldOut && (
            <div
              className={cn(
                'relative z-10 flex shrink-0 items-center rounded-full',
                quantity > 0 && 'w-full justify-between bg-brand-50',
              )}
            >
              {quantity > 0 && (
                <>
                  <button
                    type="button"
                    onClick={onRemove}
                    aria-label={t('guest.menu.removeOne', { name })}
                    className="flex size-9 items-center justify-center rounded-full text-brand-700"
                  >
                    <Minus className="size-4.5" strokeWidth={2.75} />
                  </button>
                  <span
                    className="min-w-4 text-center text-sm font-extrabold tabular"
                    aria-live="polite"
                  >
                    {quantity}
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={onAdd}
                aria-label={t('guest.menu.addOne', { name })}
                className="flex size-9 items-center justify-center rounded-full bg-brand-600 text-white shadow-glow"
              >
                <Plus className="size-4.5" strokeWidth={2.75} />
              </button>
            </div>
          )}
        </div>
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
          <h2 className="font-serif text-[28px] leading-tight font-semibold tracking-tight">
            {loc(item.name)}
          </h2>
          <p className="pt-1.5 text-lg font-extrabold whitespace-nowrap text-brand-700 tabular">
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
