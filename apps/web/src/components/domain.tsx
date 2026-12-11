import {
  LOCALES,
  type DelayLevel,
  type LocalizedText,
  type OrderDto,
  type OrderStatus,
  type TableStatus,
} from '@qr-menu/shared';
import { Check, ChefHat, Clock3, Globe, HandPlatter, PackageCheck } from 'lucide-react';
import { useState } from 'react';
import { Badge, type Tone } from '@/components/ui/Badge';
import { LOCALE_LABELS, useLocaleStore, useT } from '@/i18n';
import { cn } from '@/lib/cn';

export const ORDER_TONE: Record<OrderStatus, Tone> = {
  NEW: 'brand',
  ACCEPTED: 'lapis',
  PREPARING: 'warn',
  READY: 'ok',
  DELIVERED: 'neutral',
  PAID: 'dark',
  CANCELLED: 'late',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useT();
  return (
    <Badge tone={ORDER_TONE[status]} dot>
      {t(`status.order.${status}`)}
    </Badge>
  );
}

/** Colour scheme for a table tile, shared by the waiter app and the admin floor map. */
export const TABLE_STYLE: Record<TableStatus, { tile: string; dot: string }> = {
  FREE: { tile: 'bg-white border-line text-muted', dot: 'bg-stone-300' },
  OCCUPIED: { tile: 'bg-lapis-50 border-lapis-100 text-lapis-700', dot: 'bg-lapis-500' },
  WAITING_ORDER: { tile: 'bg-brand-50 border-brand-200 text-brand-700', dot: 'bg-brand-500' },
  IN_PROGRESS: { tile: 'bg-amber-50 border-amber-200 text-amber-800', dot: 'bg-warn' },
  FOOD_READY: { tile: 'bg-emerald-50 border-emerald-200 text-emerald-800', dot: 'bg-ok' },
  BILL_REQUESTED: { tile: 'bg-violet-50 border-violet-200 text-violet-800', dot: 'bg-violet-500' },
};

export const DELAY_STYLE: Record<DelayLevel | 'FREE', { tile: string; text: string; dot: string }> =
  {
    FREE: { tile: 'bg-white border-line', text: 'text-muted', dot: 'bg-stone-300' },
    ON_TIME: { tile: 'bg-ok-soft/60 border-emerald-200', text: 'text-emerald-800', dot: 'bg-ok' },
    WARNING: { tile: 'bg-warn-soft border-amber-300', text: 'text-amber-900', dot: 'bg-warn' },
    LATE: { tile: 'bg-late-soft border-rose-300', text: 'text-rose-800', dot: 'bg-late' },
  };

export function DelayBadge({ level, minutes }: { level: DelayLevel; minutes?: number | null }) {
  const t = useT();
  const tone: Tone = level === 'ON_TIME' ? 'ok' : level === 'WARNING' ? 'warn' : 'late';
  return (
    <Badge tone={tone}>
      <Clock3 className="size-3" aria-hidden />
      {minutes != null ? t('common.minutesShort', { n: minutes }) : t(`status.delay.${level}`)}
    </Badge>
  );
}

const CATEGORY_GRADIENTS = [
  'from-amber-100 to-orange-200',
  'from-orange-50 to-rose-200',
  'from-lime-100 to-emerald-200',
  'from-yellow-100 to-amber-200',
  'from-orange-100 to-red-200',
  'from-stone-100 to-amber-100',
];

/** Dish photo, or a warm illustrated tile with the category emoji when no photo is uploaded. */
export function DishImage({
  src,
  alt,
  emoji,
  seed = 0,
  className,
  rounded = 'rounded-2xl',
  emojiSize = 'text-4xl',
}: {
  src: string | null | undefined;
  alt: string;
  emoji: string;
  seed?: number;
  className?: string;
  rounded?: string;
  emojiSize?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setBroken(true)}
        className={cn('object-cover', rounded, className)}
      />
    );
  }
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-gradient-to-br',
        CATEGORY_GRADIENTS[Math.abs(seed) % CATEGORY_GRADIENTS.length],
        rounded,
        className,
      )}
      role="img"
      aria-label={alt}
    >
      <span className={cn('drop-shadow-sm select-none', emojiSize)}>{emoji}</span>
    </div>
  );
}

export function hashSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h;
}

export function LanguageSwitcher({
  className,
  tone = 'light',
}: {
  className?: string;
  tone?: 'light' | 'dark';
}) {
  const { locale, setLocale } = useLocaleStore();
  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full p-1',
        tone === 'light' ? 'bg-white/80 ring-1 ring-line backdrop-blur' : 'bg-white/10',
        className,
      )}
      role="group"
      aria-label="Language"
    >
      <Globe
        className={cn('mx-1 size-3.5', tone === 'light' ? 'text-muted' : 'text-white/60')}
        aria-hidden
      />
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          title={LOCALE_LABELS[l].name}
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-bold transition',
            locale === l
              ? tone === 'light'
                ? 'bg-ink text-white'
                : 'bg-white text-ink'
              : tone === 'light'
                ? 'text-muted hover:text-ink'
                : 'text-white/70 hover:text-white',
          )}
        >
          {LOCALE_LABELS[l].short}
        </button>
      ))}
    </div>
  );
}

const STEPS: { status: OrderStatus; icon: typeof Check }[] = [
  { status: 'ACCEPTED', icon: Check },
  { status: 'PREPARING', icon: ChefHat },
  { status: 'READY', icon: PackageCheck },
  { status: 'DELIVERED', icon: HandPlatter },
];
const ORDER_RANK: Record<OrderStatus, number> = {
  NEW: 0,
  ACCEPTED: 1,
  PREPARING: 2,
  READY: 3,
  DELIVERED: 4,
  PAID: 4,
  CANCELLED: -1,
};

/** Guest-facing tracker: accepted → preparing → ready → delivered (section 5.3). */
export function OrderProgress({ order }: { order: OrderDto }) {
  const t = useT();
  const rank = ORDER_RANK[order.status];
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label={t('guest.orders.progress')}>
      {STEPS.map(({ status, icon: Icon }, i) => {
        const done = rank >= i + 1;
        const current = rank === i;
        return (
          <li key={status} className="flex flex-col items-center gap-1.5 text-center">
            <div className="relative flex w-full items-center">
              <div
                className={cn(
                  'h-1 flex-1 rounded-full',
                  i === 0 ? 'bg-transparent' : done || current ? 'bg-ok' : 'bg-line',
                )}
              />
              <span
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full transition-colors',
                  done
                    ? 'bg-ok text-white'
                    : current
                      ? 'bg-white text-ink ring-2 ring-ok'
                      : 'bg-paper-2 text-muted',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <div
                className={cn(
                  'h-1 flex-1 rounded-full',
                  i === STEPS.length - 1
                    ? 'bg-transparent'
                    : done && rank > i + 1
                      ? 'bg-ok'
                      : 'bg-line',
                )}
              />
            </div>
            <span
              className={cn(
                'text-[11px] leading-tight font-semibold',
                done ? 'text-ink' : 'text-muted',
              )}
            >
              {t(`status.order.${status}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Logo({ className, name }: { className?: string; name?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-bold tracking-tight', className)}>
      <svg viewBox="0 0 64 64" className="size-7" aria-hidden>
        <rect width="64" height="64" rx="16" fill="currentColor" />
        <g fill="#f97316">
          <rect x="14" y="14" width="14" height="14" rx="3" />
          <rect x="36" y="14" width="14" height="14" rx="3" />
          <rect x="14" y="36" width="14" height="14" rx="3" />
        </g>
        <circle cx="43" cy="43" r="7" fill="#fafaf9" />
      </svg>
      {name ?? 'QR Menu'}
    </span>
  );
}

export function textOf(text: LocalizedText, locale: 'uz' | 'ru' | 'en') {
  return text[locale] || text.uz;
}
