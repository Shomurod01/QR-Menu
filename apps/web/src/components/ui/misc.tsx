import { artUrl } from '@/lib/art';
import { Loader2, Minus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Spinner({ className }: { className?: string }) {
  return (
    <Loader2 className={cn('size-5 animate-spin text-muted', className)} aria-label="Loading" />
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner className="size-7" />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-paper-2', className)} aria-hidden />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      {icon && (
        <div className="mb-4 flex size-20 items-center justify-center rounded-3xl bg-paper-2 text-3xl text-muted">
          {typeof icon === 'string' && artUrl(icon) ? (
            <img
              src={artUrl(icon)!}
              alt=""
              className="size-14 drop-shadow-[0_8px_10px_rgb(0_0_0/0.2)]"
            />
          ) : (
            icon
          )}
        </div>
      )}
      <p className="font-display text-lg font-bold tracking-tight">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max = 50,
  size = 'md',
  labels,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  labels: { decrease: string; increase: string };
}) {
  const btn = {
    sm: 'size-7 rounded-lg',
    md: 'size-9 rounded-xl',
    lg: 'size-12 rounded-2xl',
  }[size];
  return (
    <div className="inline-flex items-center gap-1 rounded-2xl bg-paper-2 p-1">
      <button
        type="button"
        aria-label={labels.decrease}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className={cn(
          btn,
          'flex items-center justify-center bg-surface text-ink shadow-sm transition active:scale-90 disabled:opacity-40',
        )}
      >
        <Minus className="size-4" />
      </button>
      <span
        className={cn('min-w-8 text-center font-bold tabular', size === 'lg' && 'min-w-10 text-lg')}
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={labels.increase}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className={cn(
          btn,
          'flex items-center justify-center bg-brand-600 text-white shadow-sm transition active:scale-90 disabled:opacity-40',
        )}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div role="tablist" className={cn('inline-flex rounded-xl bg-paper-2 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'whitespace-nowrap rounded-lg font-semibold transition',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
