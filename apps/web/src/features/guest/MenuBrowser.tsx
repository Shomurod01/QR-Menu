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
      <div className="sticky z-20 glass pt-3 pb-3" style={{ top: stickyTop }}>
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
              className="h-12 w-full rounded-2xl border border-line bg-surface pr-10 pl-11 text-[15px] placeholder:text-muted/80 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/20 focus:outline-none"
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
          className="scrollbar-none mt-3 flex gap-2 overflow-x-auto px-4"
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
                  'flex shrink-0 items-center gap-2 rounded-2xl py-1.5 pr-3.5 pl-1.5 text-sm font-bold whitespace-nowrap transition-all',
                  active
                    ? 'bg-brand-grad text-white shadow-glow'
                    : 'border border-line bg-surface text-ink-2 hover:text-ink',
                )}
              >
                <span
                  className={cn(
                    'flex size-8 items-center justify-center rounded-xl',
                    active ? 'bg-white/20' : 'bg-paper-2',
                  )}
                  aria-hidden
                >
                  {art ? <img src={art} alt="" className="size-6" /> : c.icon}
                </span>
                {loc(c.name)}
              </button>
            );
          })}
        </nav>
        <div className="scrollbar-none mt-2.5 flex gap-1.5 overflow-x-auto px-4">
          {FILTERS.map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition',
                filter === value ? 'bg-brand-600 text-white' : 'text-muted hover:text-ink',
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {t(label)}
            </button>
          ))}
        </div>
      </div>

      {featured.length > 0 && (
        <section className="pt-5" aria-labelledby="featured">
          <h2
            id="featured"
            className="flex items-center gap-2 px-4 font-display text-2xl font-bold tracking-tight"
          >
            <span className="text-brand-grad">{t('guest.menu.popular')}</span>
            <Star className="size-5 fill-brand-500 text-brand-500" aria-hidden />
          </h2>
          <ul className="scrollbar-none mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
            {featured.map(({ item, emoji }) => (
              <li key={item.id} className="w-60 shrink-0 snap-start">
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
        <div className="space-y-9 px-4 pt-5 pb-8">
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
                className="mb-3.5 flex items-baseline justify-between gap-2 font-display text-2xl font-bold tracking-tight"
              >
                {loc(c.name)}
                <span className="font-sans text-xs font-bold text-muted">
                  {t('guest.menu.itemsCount', { n: c.items.length })}
                </span>
              </h2>
              <ul className="grid grid-cols-2 gap-3">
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
          <Leaf className="size-3.5 text-emerald-700" aria-label={t('guest.menu.tags.vegetarian')} />
        </span>
      )}
    </div>
  );
}

/** Grid card: big illustration, name, price and a one-tap add button. */
function DishCard(props: CardProps) {
  const { item, emoji, onOpen } = props;
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const soldOut = !item.available;

  return (
    <div
      className={cn(
        'group relative flex h-full flex-col rounded-[1.4rem] border border-line/70 bg-surface p-2 shadow-card transition',
        soldOut ? 'opacity-55' : 'hover:-translate-y-0.5 active:scale-[0.98]',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 z-[1] rounded-[1.4rem]"
        aria-label={loc(item.name)}
      />
      <div className="relative">
        <DishImage
          src={item.imageUrl}
          alt={loc(item.name)}
          emoji={emoji}
          seed={hashSeed(item.id)}
          className={cn('aspect-square w-full', soldOut && 'grayscale')}
          rounded="rounded-[1.1rem]"
          artScale="w-[64%] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
        />
        <div className="absolute top-2 left-2 flex gap-1">
          {item.tags.includes('bestseller') && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">
              <Star className="size-2.5 fill-white text-white" aria-hidden />
              {t('guest.menu.tags.bestseller')}
            </span>
          )}
        </div>
        <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-bold text-ink-2 backdrop-blur">
          <Clock3 className="size-2.5" aria-hidden />
          {t('guest.menu.prepTime', { n: item.prepMinutes })}
        </span>
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">
              {t('guest.menu.soldOut')}
            </span>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-1.5 pt-2.5 pb-1">
        <h3 className="text-[15px] leading-tight font-bold">{loc(item.name)}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted">{loc(item.description)}</p>
        <div className="mt-auto flex items-end justify-between gap-1 pt-2.5">
          <div>
            <TagRow item={item} />
            <p className="mt-1 text-[15px] font-extrabold tracking-tight tabular">
              {money(item.price)}
            </p>
            {item.portion && <p className="text-[11px] text-muted">{item.portion}</p>}
          </div>
          {!soldOut && <AddButton {...props} />}
        </div>
      </div>
    </div>
  );
}

/** Wide card for the "popular" carousel. */
function FeaturedCard(props: CardProps) {
  const { item, emoji, onOpen } = props;
  const loc = useLocalized();
  const money = useMoney();
  return (
    <div className="group relative overflow-hidden rounded-[1.6rem] bg-mesh p-4 text-white shadow-float">
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 z-[1]"
        aria-label={loc(item.name)}
      />
      <DishImage
        src={item.imageUrl}
        alt={loc(item.name)}
        emoji={emoji}
        seed={hashSeed(item.id)}
        className="mx-auto h-32 w-full !bg-transparent ![background-image:none]"
        artScale="w-32 transition-transform duration-300 group-hover:scale-110"
      />
      <h3 className="mt-2 font-display text-xl leading-tight font-bold">{loc(item.name)}</h3>
      <p className="mt-0.5 line-clamp-1 text-xs text-white/65">{loc(item.description)}</p>
      <div className="mt-3 flex items-center justify-between">
        <p className="text-lg font-extrabold tabular">{money(item.price)}</p>
        <AddButton {...props} className="!bg-white !bg-none !text-brand-700" />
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
