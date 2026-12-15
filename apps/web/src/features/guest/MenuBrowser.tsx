import type { CategoryDto, MenuItemDto } from '@qr-menu/shared';
import { Clock3, Flame, Leaf, Plus, Search, Sparkles, Star, X } from 'lucide-react';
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

  // Scroll-spy: the active category is the last section whose heading has passed under the sticky bar.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = stickyTop + 140;
      let current: string | null = visible[0]?.id ?? null;
      for (const c of visible) {
        const el = sectionRefs.current.get(c.id);
        if (el && el.getBoundingClientRect().top <= line) current = c.id;
      }
      setActiveCat(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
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

  const showFeatured = !query.trim() && filter === 'all';
  const featured = showFeatured
    ? (categories ?? []).flatMap((c) =>
        c.items
          .filter((i) => i.available && i.tags.includes('bestseller'))
          .map((item) => ({ item, emoji: item.emoji ?? c.icon })),
      )
    : [];

  return (
    <div>
      {/* Search + categories (sticky) */}
      <div
        className="sticky z-20 border-b border-line/50 glass pt-3 pb-2.5"
        style={{ top: stickyTop }}
      >
        <div className="flex gap-2 px-4">
          <label className="relative block flex-1">
            <span className="sr-only">{t('guest.menu.search')}</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('guest.menu.search')}
              className="h-11 w-full rounded-2xl border border-line bg-surface pr-10 pl-11 text-[15px] placeholder:text-muted/80 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/20 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t('common.clear')}
                className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-paper-2 text-muted"
              >
                <X className="size-3.5" />
              </button>
            )}
          </label>
        </div>
        <nav
          ref={navRef}
          className="scrollbar-none mt-2.5 flex gap-2 overflow-x-auto px-4"
          aria-label={t('guest.menu.categories')}
        >
          {visible.map((c) => {
            const active = activeCat === c.id;
            const art = artUrl(c.icon);
            return (
              <button
                key={c.id}
                data-chip={c.id}
                type="button"
                onClick={() => jumpTo(c.id)}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-1.5 rounded-full border pr-3.5 pl-1.5 text-[13px] font-bold whitespace-nowrap transition-colors',
                  active
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-line bg-surface text-ink-2 hover:text-ink',
                )}
              >
                <span
                  className={cn(
                    'flex size-6.5 items-center justify-center rounded-full',
                    active ? 'bg-white/20' : 'bg-paper-2',
                  )}
                  aria-hidden
                >
                  {art ? <img src={art} alt="" className="size-5" /> : c.icon}
                </span>
                {loc(c.name)}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="scrollbar-none flex gap-2 overflow-x-auto px-4 pt-3">
        {FILTERS.map(({ value, icon: Icon, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={cn(
              'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors',
              filter === value
                ? 'border-brand-200 bg-brand-50 text-brand-700'
                : 'border-transparent text-muted hover:text-ink',
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {t(label)}
          </button>
        ))}
      </div>

      {featured.length > 0 && (
        <section className="pt-4" aria-labelledby="featured">
          <h2
            id="featured"
            className="flex items-center gap-1.5 px-4 font-display text-lg font-bold tracking-tight"
          >
            <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
            {t('guest.menu.popular')}
          </h2>
          <ul className="scrollbar-none mt-2 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1">
            {featured.map(({ item, emoji }) => (
              <li key={item.id} className="w-[16.5rem] shrink-0 snap-start">
                <FeaturedCard
                  item={item}
                  emoji={emoji}
                  quantity={qtyByItem.get(item.id) ?? 0}
                  onOpen={() => setSelected({ item, emoji })}
                  onQuickAdd={() => add(item.id, 1)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={t('guest.menu.nothingFound')}
          description={t('guest.menu.nothingFoundHint')}
        />
      ) : (
        <div className="space-y-7 px-4 pt-5 pb-24">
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
                className="mb-1 flex items-baseline justify-between gap-2 font-display text-xl font-bold tracking-tight"
              >
                {loc(c.name)}
                <span className="font-sans text-xs font-bold text-muted">
                  {t('guest.menu.itemsCount', { n: c.items.length })}
                </span>
              </h2>
              <ul className="divide-y divide-line/70">
                {c.items.map((item) => (
                  <li key={item.id}>
                    <DishCard
                      item={item}
                      emoji={item.emoji ?? c.icon}
                      quantity={qtyByItem.get(item.id) ?? 0}
                      onOpen={() => setSelected({ item, emoji: item.emoji ?? c.icon })}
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

interface CardProps {
  item: MenuItemDto;
  emoji: string;
  quantity: number;
  onOpen: () => void;
  onQuickAdd: () => void;
}

function AddButton({ item, quantity, onQuickAdd, className }: CardProps & { className?: string }) {
  const t = useT();
  const loc = useLocalized();
  const [bump, setBump] = useState(0);
  return (
    <button
      key={bump}
      type="button"
      onClick={() => {
        onQuickAdd();
        setBump((b) => b + 1);
      }}
      aria-label={t('guest.menu.addOne', { name: loc(item.name) })}
      className={cn(
        'relative z-10 flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-sm font-extrabold text-white transition active:scale-90',
        quantity > 0 ? 'bg-brand-grad shadow-glow animate-pop' : 'bg-brand-600 text-white',
        className,
      )}
    >
      {quantity > 0 ? quantity : <Plus className="size-4.5" strokeWidth={2.75} />}
    </button>
  );
}

function TagRow({ item }: { item: MenuItemDto }) {
  const t = useT();
  const veg = item.tags.includes('vegetarian') || item.tags.includes('vegan');
  if (!item.tags.includes('spicy') && !veg) return null;
  return (
    <div className="flex gap-1">
      {item.tags.includes('spicy') && (
        <span
          title={t('guest.menu.tags.spicy')}
          className="flex size-6 items-center justify-center rounded-full bg-late-soft"
        >
          <Flame className="size-3.5 text-rose-700" aria-label={t('guest.menu.tags.spicy')} />
        </span>
      )}
      {veg && (
        <span
          title={t('guest.menu.tags.vegetarian')}
          className="flex size-6 items-center justify-center rounded-full bg-ok-soft"
        >
          <Leaf
            className="size-3.5 text-emerald-700"
            aria-label={t('guest.menu.tags.vegetarian')}
          />
        </span>
      )}
    </div>
  );
}

/** List row: text on the left, photo with a one-tap add button on the right. */
function DishCard(props: CardProps) {
  const { item, emoji, onOpen } = props;
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const soldOut = !item.available;

  return (
    <div className={cn('relative flex gap-3 py-3.5', soldOut && 'opacity-55')}>
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 z-[1] rounded-xl"
        aria-label={loc(item.name)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-[15px] leading-snug font-bold">{loc(item.name)}</h3>
        {loc(item.description) && (
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">
            {loc(item.description)}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-2">
          <span className="text-[15px] font-extrabold tracking-tight tabular">
            {money(item.price)}
          </span>
          {item.portion && <span className="text-xs text-muted">{item.portion}</span>}
          <span className="inline-flex items-center gap-0.5 text-xs text-muted">
            <Clock3 className="size-3" aria-hidden />
            {t('guest.menu.prepTime', { n: item.prepMinutes })}
          </span>
          <TagRow item={item} />
        </div>
      </div>
      <div className="relative size-[6.75rem] shrink-0">
        <DishImage
          src={item.imageUrl}
          alt={loc(item.name)}
          emoji={emoji}
          seed={hashSeed(item.id)}
          className={cn('size-full', soldOut && 'grayscale')}
          rounded="rounded-2xl"
          artScale="w-[66%]"
        />
        {item.tags.includes('bestseller') && (
          <span className="absolute top-1.5 left-1.5 flex size-5.5 items-center justify-center rounded-full bg-white/95 shadow-sm">
            <Star
              className="size-3 fill-amber-400 text-amber-400"
              aria-label={t('guest.menu.tags.bestseller')}
            />
          </span>
        )}
        {soldOut ? (
          <span className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-ink py-0.5 text-center text-[11px] font-bold text-white">
            {t('guest.menu.soldOut')}
          </span>
        ) : (
          <AddButton {...props} className="absolute -right-1.5 -bottom-1.5 ring-4 ring-surface" />
        )}
      </div>
    </div>
  );
}

/** Compact card for the "popular" strip: small photo, name, price, add. */
function FeaturedCard(props: CardProps) {
  const { item, emoji, onOpen } = props;
  const loc = useLocalized();
  const money = useMoney();
  return (
    <div className="relative flex h-full items-center gap-3 rounded-2xl border border-line bg-surface p-2 pr-3 shadow-card">
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 z-[1] rounded-2xl"
        aria-label={loc(item.name)}
      />
      <DishImage
        src={item.imageUrl}
        alt={loc(item.name)}
        emoji={emoji}
        seed={hashSeed(item.id)}
        className="size-16 shrink-0"
        rounded="rounded-xl"
        artScale="w-[72%]"
      />
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm leading-tight font-bold">{loc(item.name)}</h3>
        <p className="mt-1 text-sm font-extrabold tabular">{money(item.price)}</p>
      </div>
      <AddButton {...props} />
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
