import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** bottom = mobile sheet, right = desktop drawer, center = dialog. */
  side?: 'bottom' | 'right' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  hideClose?: boolean;
  className?: string;
}

const WIDTHS = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };

/**
 * Accessible overlay used for bottom sheets, drawers and dialogs:
 * Escape closes, focus moves into the panel and returns afterwards, background scroll is locked.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = 'bottom',
  size = 'md',
  hideClose,
  className,
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => panelRef.current?.focus());
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const position = {
    bottom:
      'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[1.75rem] animate-slide-up sm:inset-x-auto sm:left-1/2 sm:bottom-6 sm:w-full sm:-translate-x-1/2 sm:rounded-[1.75rem]',
    right: 'inset-y-0 right-0 h-dvh w-full rounded-l-[1.5rem] animate-fade-in',
    center:
      'left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-[1.5rem] animate-pop',
  }[side];

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-ink/40 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          'absolute flex flex-col bg-white/92 shadow-float backdrop-blur-2xl outline-none',
          position,
          WIDTHS[size],
          side === 'right' && 'sm:max-w-xl',
          className,
        )}
      >
        {side === 'bottom' && (
          <div
            className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden"
            aria-hidden
          />
        )}
        {(title || !hideClose) && (
          <div className="flex shrink-0 items-start justify-between gap-4 px-5 pt-4 pb-3 sm:px-6 sm:pt-5">
            <div className="min-w-0">
              {title && (
                <h2 id={titleId} className="text-lg font-bold tracking-tight">
                  {title}
                </h2>
              )}
              {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
            </div>
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="-mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-paper-2 text-ink-2 transition hover:bg-line"
              >
                <X className="size-4.5" />
              </button>
            )}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-line/70 px-5 py-4 safe-bottom sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
