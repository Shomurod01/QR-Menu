import type { FloorTableDto } from '@qr-menu/shared';
import { BellRing, Clock3, ReceiptText, UserRound, Users } from 'lucide-react';
import { DELAY_STYLE, TABLE_STYLE } from '@/components/domain';
import { useMoney } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { cn } from '@/lib/cn';

/**
 * A table on the floor.
 * - `status` colours (waiter): free / occupied / waiting / in progress / ready / bill.
 * - `delay` colours (admin map, section 7.1): free / on time / waiting / late.
 */
export function TableTile({
  table,
  variant,
  onClick,
  selected,
}: {
  table: FloorTableDto;
  variant: 'status' | 'delay';
  onClick?: () => void;
  selected?: boolean;
}) {
  const t = useT();
  const money = useMoney();
  const free = table.status === 'FREE';
  const delayKey = free ? 'FREE' : (table.delay ?? 'ON_TIME');
  const tile = variant === 'status' ? TABLE_STYLE[table.status].tile : DELAY_STYLE[delayKey].tile;
  const dot = variant === 'status' ? TABLE_STYLE[table.status].dot : DELAY_STYLE[delayKey].dot;
  const hasCall = table.openCalls.length > 0;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('common.tableN', { n: table.number })}
      className={cn(
        'group relative flex min-h-32 min-w-0 flex-col overflow-hidden rounded-[1.35rem] border p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-float active:translate-y-0',
        free ? 'border-dashed border-line bg-surface/60' : cn('shadow-card', tile),
        selected && 'ring-4 ring-ink/15',
        hasCall && 'animate-pulse-ring',
        table.delay === 'LATE' && variant === 'delay' && 'animate-pulse-ring',
      )}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <span className="font-display text-[34px] leading-none font-extrabold tracking-tight text-ink tabular">
          {table.number}
        </span>
        <span className={cn('mt-1.5 size-3 rounded-full ring-4 ring-white/60', dot)} aria-hidden />
      </div>
      {variant === 'status' ? (
        <p className="mt-1.5 text-xs leading-tight font-bold break-words">
          {t(`status.table.${table.status}`)}
        </p>
      ) : (
        // Admin map: whose table it is, free or busy.
        <p
          className={cn(
            'mt-1.5 flex min-w-0 items-start gap-1 text-[13px] leading-tight font-bold',
            !table.waiter && 'text-muted',
          )}
        >
          <UserRound className="mt-px size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">
            {table.waiter?.name ?? t('admin.floor.unassigned')}
          </span>
        </p>
      )}
      <div className="mt-auto flex w-full flex-wrap items-center gap-x-2 gap-y-1 pt-3 text-[11px] font-bold whitespace-nowrap text-ink-2/80">
        {free ? (
          <>
            {variant === 'delay' && <span>{t('status.table.FREE')}</span>}
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" /> {table.seats}
            </span>
          </>
        ) : (
          <>
            {table.elapsedMinutes !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-1.5 py-0.5 tabular">
                <Clock3 className="size-3" />
                {t('common.minutesShort', { n: table.elapsedMinutes })}
              </span>
            )}
            {table.sessionTotal > 0 && (
              <span className="ml-auto tabular">{money(table.sessionTotal)}</span>
            )}
          </>
        )}
      </div>
      {!free && <span className={cn('absolute inset-x-0 bottom-0 h-1', dot)} aria-hidden />}
      {hasCall && (
        <span className="absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-late text-white shadow-lg">
          {table.openCalls.includes('BILL') ? (
            <ReceiptText className="size-4" />
          ) : (
            <BellRing className="size-4" />
          )}
        </span>
      )}
    </button>
  );
}
