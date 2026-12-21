import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';
import { cleanNumberText, numberFromText } from '@/lib/numberText';

const control =
  'w-full min-w-0 rounded-xl border border-slate-300 bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/70 transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 focus:outline-none disabled:bg-paper-2';

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-semibold text-ink-2">
          {label}
        </label>
      )}
      {children(id)}
      {error ? (
        <p className="text-xs font-medium text-rose-700">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn(control, 'h-11', className)} {...rest} />;
  },
);

/**
 * Number field that can really be emptied: it keeps the typed text itself, because a plain number
 * state turns "" into 0 and the next digit then reads "01". Out-of-range values settle on blur.
 */
export function NumberInput({
  value,
  onChange,
  min = 0,
  max,
  decimals = false,
  onBlur,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min' | 'max'> & {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  decimals?: boolean;
}) {
  const [text, setText] = useState(String(value));
  // Follow changes that did not come from typing here (another record opened, amounts re-split).
  const shown = numberFromText(text) === value ? text : String(value);

  return (
    <Input
      {...rest}
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={shown}
      onChange={(e) => {
        const next = cleanNumberText(e.target.value, decimals);
        setText(next);
        onChange(numberFromText(next));
      }}
      onBlur={(e) => {
        // A required field left empty stays empty, so the form asks for it.
        if (shown !== '' || !rest.required) {
          const settled = Math.min(max ?? Infinity, Math.max(min, numberFromText(shown)));
          setText(String(settled));
          if (settled !== value) onChange(settled);
        }
        onBlur?.(e);
      }}
    />
  );
}

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(control, 'min-h-20 py-2.5', className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn(control, 'h-11 pr-8', className)} {...rest}>
        {children}
      </select>
    );
  },
);

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
        checked ? 'bg-ok' : 'bg-line',
      )}
    >
      <span
        className={cn(
          'inline-block size-5 rounded-full bg-surface shadow transition-transform',
          checked ? 'translate-x-5.5' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}
