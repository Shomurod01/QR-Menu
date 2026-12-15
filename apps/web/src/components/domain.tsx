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
import { artUrl } from '@/lib/art';
import { cn } from '@/lib/cn';

export { artUrl };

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
  FREE: { tile: 'bg-surface border-line text-muted', dot: 'bg-stone-300' },
  OCCUPIED: { tile: 'bg-lapis-50 border-lapis-100 text-lapis-700', dot: 'bg-lapis-500' },
  WAITING_ORDER: { tile: 'bg-brand-50 border-brand-200 text-brand-700', dot: 'bg-brand-500' },
  IN_PROGRESS: { tile: 'bg-amber-50 border-amber-200 text-amber-800', dot: 'bg-warn' },
  FOOD_READY: { tile: 'bg-emerald-50 border-emerald-200 text-emerald-800', dot: 'bg-ok' },
  BILL_REQUESTED: { tile: 'bg-violet-50 border-violet-200 text-violet-800', dot: 'bg-violet-500' },
};

export const DELAY_STYLE: Record<DelayLevel | 'FREE', { tile: string; text: string; dot: string }> =
  {
    FREE: { tile: 'bg-surface border-line', text: 'text-muted', dot: 'bg-stone-300' },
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

/** Soft colour washes behind dish art; they read well on both the light and night themes. */
const TINTS = [
  ['33 150 243', '144 202 249'],
  ['100 181 246', '187 222 251'],
  ['66 165 245', '129 212 250'],
  ['30 136 229', '179 229 252'],
  ['79 195 247', '144 202 249'],
  ['41 182 246', '187 222 251'],
];

/** Dish photo, or a 3D illustration on a soft colour wash when no photo is uploaded. */
export function DishImage({
  src,
  alt,
  emoji,
  seed = 0,
  className,
  rounded = 'rounded-2xl',
  artScale = 'w-[68%]',
}: {
  src: string | null | undefined;
  alt: string;
  emoji: string;
  seed?: number;
  className?: string;
  rounded?: string;
  artScale?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setBroken(true)}
        className={cn('bg-paper-2 object-cover', rounded, className)}
      />
    );
  }
  const [a, b] = TINTS[Math.abs(seed) % TINTS.length]!;
  const art = artUrl(emoji);
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-paper-2',
        rounded,
        className,
      )}
      style={{
        backgroundImage: `radial-gradient(90% 90% at 20% 15%, rgb(${a} / 0.30), transparent 65%), radial-gradient(80% 80% at 90% 100%, rgb(${b} / 0.26), transparent 60%)`,
      }}
      role="img"
      aria-label={alt}
    >
      {art ? (
        <img
          src={art}
          alt=""
          loading="lazy"
          draggable={false}
          className={cn(
            'aspect-square drop-shadow-[0_10px_14px_rgb(0_0_0/0.28)] select-none',
            artScale,
          )}
        />
      ) : (
        <span className="text-4xl drop-shadow-sm select-none">{emoji}</span>
      )}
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
        tone === 'light' ? 'bg-surface/80 ring-1 ring-line backdrop-blur' : 'bg-white/10',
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
                ? 'bg-brand-600 text-white'
                : 'bg-surface text-ink'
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
                      ? 'bg-surface text-ink ring-2 ring-ok'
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

/** Brand mark: an original choynak (teapot) and piyola (tea bowl) on the light-blue tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-8 shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#42a5f5" />
          <stop offset="1" stopColor="#1565c0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#logo-grad)" />
      <g>
        <path
          d="M15 37 Q9 34 7.5 27"
          stroke="#fff"
          strokeWidth="3.6"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M44 30.5 q7.5 0.5 7 7 q-0.5 5 -7.5 5.5"
          stroke="#fff"
          strokeWidth="3.2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M13 41c0-9 7-15.5 16.5-15.5S46 32 46 41c0 3-2.2 5-5 5H18c-2.8 0-5-2-5-5z"
          fill="#fff"
        />
        <path d="M21.5 26c0-3.2 3.6-5.2 8-5.2s8 2 8 5.2z" fill="#fff" />
        <circle cx="29.5" cy="18.3" r="2.4" fill="#fff" />
        <path
          d="M17 37.5h25"
          stroke="#1976d2"
          strokeWidth="1.8"
          strokeDasharray="0.1 3.6"
          strokeLinecap="round"
        />
        <path
          d="M41.5 47.5h16c0 4.8-3.6 8.5-8 8.5s-8-3.7-8-8.5z"
          fill="#bbdefb"
          stroke="#fff"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M45 51.3h9"
          stroke="#1976d2"
          strokeWidth="1.6"
          strokeDasharray="0.1 2.6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function Logo({ className, name }: { className?: string; name?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-bold tracking-tight', className)}>
      <LogoMark />
      {name}
    </span>
  );
}

export function textOf(text: LocalizedText, locale: 'uz' | 'ru') {
  return text[locale] || text.uz;
}
