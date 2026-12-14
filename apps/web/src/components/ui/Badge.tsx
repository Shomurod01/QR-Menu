import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type Tone = 'neutral' | 'brand' | 'lapis' | 'ok' | 'warn' | 'late' | 'dark';

const TONES: Record<Tone, string> = {
  neutral: 'bg-paper-2 text-ink-2 ring-line',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200',
  lapis: 'bg-lapis-50 text-lapis-700 ring-lapis-100',
  ok: 'bg-ok-soft text-emerald-800 ring-emerald-200',
  warn: 'bg-warn-soft text-amber-800 ring-amber-200',
  late: 'bg-late-soft text-rose-800 ring-rose-200',
  dark: 'bg-brand-700 text-white ring-brand-700',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
  dot,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
