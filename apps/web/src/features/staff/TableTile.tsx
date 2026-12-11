import type { FloorTableDto } from '@qr-menu/shared';
import { BellRing, ReceiptText, Users } from 'lucide-react';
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
        'group relative flex min-h-28 min-w-0 flex-col rounded-2xl border-2 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-card active:translate-y-0',
        tile,
        selected && 'ring-4 ring-ink/15',
        hasCall && 'animate-pulse-ring',
        table.delay === 'LATE' && variant === 'delay' && 'animate-pulse-ring',
      )}
    >
      <div className="flex w-full items-start justify-between">
        <span className="text-2xl leading-none font-extrabold text-ink tabular">
          {table.number}
        </span>
        <span className={cn('mt-1 size-2.5 rounded-full', dot)} aria-hidden />
      </div>
      <p className="mt-1 text-xs leading-tight font-bold break-words">
        {variant === 'status'
          ? t(`status.table.${table.status}`)
          : free
            ? t('status.table.FREE')
            : (table.waiter?.name ?? t('admin.floor.unassigned'))}
      </p>
      <div className="mt-auto flex w-full flex-wrap items-center gap-x-2 gap-y-0.5 pt-2 text-[11px] whitespace-nowrap font-semibold text-ink-2/80">
        {free ? (
          <span className="inline-flex items-center gap-1">
            <Users className="size-3" /> {table.seats}
          </span>
        ) : (
          <>
            {table.elapsedMinutes !== null && (
              <span className="tabular">
                {t('common.minutesShort', { n: table.elapsedMinutes })}
              </span>
            )}
            {table.sessionTotal > 0 && (
              <span className="ml-auto tabular">{money(table.sessionTotal)}</span>
            )}
          </>
        )}
      </div>
      {hasCall && (
        <span className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-late text-white shadow-lg">
          {table.openCalls.includes('BILL') ? (
            <ReceiptText className="size-3.5" />
          ) : (
            <BellRing className="size-3.5" />
          )}
        </span>
      )}
    </button>
  );
}
