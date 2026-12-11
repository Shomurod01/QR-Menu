import type { CategoryDto, MenuItemDto } from '@qr-menu/shared';
import { Clock3, Flame, Leaf, Plus, Search, Sparkles, Star, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DishImage, hashSeed } from '@/components/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { EmptyState, QuantityStepper, Skeleton } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useLocalized, useT, type TKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { useMoney } from '@/hooks/useRestaurant';
import { useMenu } from './api';
import type { CartStore } from './store';

type Filter = 'all' | 'bestseller' | 'vegetarian' | 'spicy';

const FILTERS: { value: Filter; icon: typeof Flame; label: TKey }[] = [
  { value: 'all', icon: Sparkles, label: 'guest.menu.filters.all' },
  { value: 'bestseller', icon: Star, label: 'guest.menu.filters.bestseller' },
  { value: 'vegetarian', icon: Leaf, label: 'guest.menu.filters.vegetarian' },
  { value: 'spicy', icon: Flame, label: 'guest.menu.filters.spicy' },
];

function matchesFilter(item: MenuItemDto, filter: Filter) {
  if (filter === 'all') return true;
  if (filter === 'vegetarian')
    return item.tags.includes('vegetarian') || item.tags.includes('vegan');
  return item.tags.includes(filter);
}

/** The full-menu experience shared by ordering at the table and pre-ordering from home. */
export function MenuBrowser({ cart, stickyTop = 0 }: { cart: CartStore; stickyTop?: number }) {
  const t = useT();
  const loc = useLocalized();
  const { data: categories, isLoading, isError, refetch } = useMenu();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [selected, setSelected] = useState<{ item: MenuItemDto; emoji: string } | null>(null);
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  const navRef = useRef<HTMLDivElement>(null);
  const lines = cart((s) => s.lines);
  const add = cart((s) => s.add);

  const qtyByItem = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines) m.set(l.menuItemId, (m.get(l.menuItemId) ?? 0) + l.quantity);
    return m;
  }, [lines]);

  const visible: CategoryDto[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (categories ?? [])
      .map((c) => ({
        ...c,
        items: c.items.filter((i) => {
          if (!matchesFilter(i, filter)) return false;
          if (!q) return true;
          return [i.name.uz, i.name.ru, i.name.en, loc(i.description), loc(i.ingredients)]
            .join(' ')
            .toLowerCase()
            .includes(q);
        }),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, query, filter, loc]);

  // Scroll-spy: highlight the category currently on screen.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActiveCat(top.target.getAttribute('data-category'));
      },
      { rootMargin: `-${stickyTop + 120}px 0px -60% 0px` },
    );
    sectionRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [visible, stickyTop]);

  useEffect(() => {
    if (!activeCat || !navRef.current) return;
    const chip = navRef.current.querySelector<HTMLElement>(`[data-chip="${activeCat}"]`);
    chip?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeCat]);

  const jumpTo = (id: string) => {
    const el = sectionRefs.current.get(id);
    if (!el) return;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - stickyTop - 110,
      behavior: 'smooth',
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-3 px-4 pt-4">
        <Skeleton className="h-11" />
        <Skeleton className="h-9 w-2/3" />
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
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
      {/* Search + filters + categories (sticky) */}
      <div className="sticky z-20 bg-paper/95 pt-3 pb-2 backdrop-blur" style={{ top: stickyTop }}>
        <div className="px-4">
          <label className="relative block">
            <span className="sr-only">{t('guest.menu.search')}</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('guest.menu.search')}
              className="h-11 w-full rounded-2xl border border-line bg-white pr-10 pl-10 text-[15px] shadow-sm placeholder:text-muted/70 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t('common.clear')}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-paper-2 text-muted"
              >
                <X className="size-3.5" />
              </button>
            )}
          </label>
        </div>
        <div className="scrollbar-none mt-2.5 flex gap-2 overflow-x-auto px-4">
          {FILTERS.map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition',
                filter === value
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-white text-ink-2',
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {t(label)}
            </button>
          ))}
        </div>
        <nav
          ref={navRef}
          className="scrollbar-none mt-2 flex gap-1 overflow-x-auto border-b border-line px-4"
          aria-label={t('guest.menu.categories')}
        >
          {visible.map((c) => (
            <button
              key={c.id}
              data-chip={c.id}
              type="button"
              onClick={() => jumpTo(c.id)}
              className={cn(
                'relative shrink-0 px-3 py-2.5 text-sm font-bold whitespace-nowrap transition-colors',
                activeCat === c.id ? 'text-ink' : 'text-muted hover:text-ink-2',
              )}
            >
              <span className="mr-1" aria-hidden>
                {c.icon}
              </span>
              {loc(c.name)}
              {activeCat === c.id && (
                <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600" />
              )}
            </button>
          ))}
        </nav>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={t('guest.menu.nothingFound')}
          description={t('guest.menu.nothingFoundHint')}
        />
      ) : (
        <div className="space-y-8 px-4 pt-4 pb-6">
          {visible.map((c) => (
            <section
              key={c.id}
              data-category={c.id}
              ref={(el) => {
                if (el) sectionRefs.current.set(c.id, el);
                else sectionRefs.current.delete(c.id);
              }}
              aria-labelledby={`cat-${c.id}`}
            >
              <h2
                id={`cat-${c.id}`}
                className="mb-3 flex items-baseline gap-2 font-display text-2xl font-semibold"
              >
                <span aria-hidden>{c.icon}</span>
                {loc(c.name)}
                <span className="font-sans text-sm font-semibold text-muted">{c.items.length}</span>
              </h2>
              <ul className="space-y-3">
                {c.items.map((item) => (
                  <li key={item.id}>
                    <DishRow
                      item={item}
                      emoji={c.icon}
                      quantity={qtyByItem.get(item.id) ?? 0}
                      onOpen={() => setSelected({ item, emoji: c.icon })}
                      onQuickAdd={() => add(item.id, 1)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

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

function DishRow({
  item,
  emoji,
  quantity,
  onOpen,
  onQuickAdd,
}: {
  item: MenuItemDto;
  emoji: string;
  quantity: number;
  onOpen: () => void;
  onQuickAdd: () => void;
}) {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const soldOut = !item.available;
  const [bump, setBump] = useState(0);

  return (
    <div
      className={cn(
        'group relative flex gap-3 rounded-[1.25rem] border border-line/60 bg-white p-3 shadow-card transition',
        soldOut ? 'opacity-60' : 'active:scale-[0.99]',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 rounded-[1.25rem]"
        aria-label={loc(item.name)}
      />
      <div className="pointer-events-none flex min-w-0 flex-1 flex-col">
        <div className="mb-1 flex flex-wrap gap-1">
          {item.tags.includes('bestseller') && (
            <Badge tone="brand">
              <Star className="size-3 fill-current" aria-hidden />
              {t('guest.menu.tags.bestseller')}
            </Badge>
          )}
          {item.tags.includes('spicy') && <Badge tone="late">🌶 {t('guest.menu.tags.spicy')}</Badge>}
          {(item.tags.includes('vegetarian') || item.tags.includes('vegan')) && (
            <Badge tone="ok">
              <Leaf className="size-3" aria-hidden />
              {t('guest.menu.tags.vegetarian')}
            </Badge>
          )}
        </div>
        <h3 className="text-[15px] leading-snug font-bold">{loc(item.name)}</h3>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">
          {loc(item.description)}
        </p>
        <div className="mt-auto flex items-center gap-2 pt-2 text-xs text-muted">
          {item.portion && <span>{item.portion}</span>}
          {item.portion && <span aria-hidden>·</span>}
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3" aria-hidden />
            {t('guest.menu.prepTime', { n: item.prepMinutes })}
          </span>
        </div>
        <p className="mt-1 text-base font-extrabold tabular">{money(item.price)}</p>
      </div>
      <div className="relative shrink-0">
        <DishImage
          src={item.imageUrl}
          alt={loc(item.name)}
          emoji={emoji}
          seed={hashSeed(item.id)}
          className={cn('size-28', soldOut && 'grayscale')}
        />
        {soldOut ? (
          <span className="absolute inset-x-1.5 bottom-1.5 rounded-lg bg-ink/85 py-1 text-center text-[11px] font-bold text-white">
            {t('guest.menu.soldOut')}
          </span>
        ) : (
          <button
            key={bump}
            type="button"
            onClick={() => {
              onQuickAdd();
              setBump((b) => b + 1);
            }}
            aria-label={t('guest.menu.addOne', { name: loc(item.name) })}
            className={cn(
              'absolute -right-1.5 -bottom-1.5 z-10 flex h-10 min-w-10 items-center justify-center rounded-full px-2.5 text-sm font-extrabold shadow-lg ring-4 ring-white transition active:scale-90',
              quantity > 0 ? 'bg-brand-600 text-white animate-pop' : 'bg-ink text-white',
            )}
          >
            {quantity > 0 ? quantity : <Plus className="size-5" />}
          </button>
        )}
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
            <Button block size="xl" variant="brand" onClick={() => onAdd(qty, note)}>
              {t('guest.dish.add')} · <span className="tabular">{money(item.price * qty)}</span>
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
          className="aspect-[16/10] w-full"
          rounded="rounded-none sm:rounded-t-[1.75rem]"
          emojiSize="text-7xl"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full bg-white/90 shadow backdrop-blur"
        >
          <X className="size-4.5" />
        </button>
      </div>
      <div className="pt-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-[26px] leading-tight font-semibold">{loc(item.name)}</h2>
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
        {loc(item.ingredients) && (
          <div className="mt-4 rounded-2xl bg-paper p-3.5">
            <p className="text-xs font-bold tracking-wide text-muted uppercase">
              {t('guest.dish.ingredients')}
            </p>
            <p className="mt-1 text-sm text-ink-2">{loc(item.ingredients)}</p>
          </div>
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
