import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Delete, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { PageLoader } from '@/components/ui/misc';
import { useT } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useErrorMessage } from '@/lib/errors';

export interface VaultState {
  /** A vault PIN exists. */
  set: boolean;
  /** This admin unlocked it recently (the server keeps it open for 15 minutes of use). */
  open: boolean;
}

/** Fired by the API client when the server says the vault closed, e.g. after a quiet spell. */
export const VAULT_LOCKED_EVENT = 'qr-vault-locked';

export function useVault() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['vault'],
    queryFn: () => api.get<VaultState>('/admin/vault'),
    refetchInterval: 60_000,
  });
  useEffect(() => {
    const onLocked = () => void qc.invalidateQueries({ queryKey: ['vault'] });
    window.addEventListener(VAULT_LOCKED_EVENT, onLocked);
    return () => window.removeEventListener(VAULT_LOCKED_EVENT, onLocked);
  }, [qc]);
  return query;
}

/** Shows its content only while the vault is open; otherwise the vault PIN pad. */
export function VaultGate({ children, compact }: { children: ReactNode; compact?: boolean }) {
  const { data, isLoading } = useVault();
  if (isLoading || !data) return <PageLoader />;
  if (data.open) return <>{children}</>;
  return <VaultPad set={data.set} compact={compact} />;
}

/** Four-digit pad that opens the vault, or creates its PIN the first time (typed twice). */
function VaultPad({ set, compact }: { set: boolean; compact?: boolean }) {
  const t = useT();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = async (code: string) => {
    if (!set && first === null) {
      setFirst(code);
      setPin('');
      return;
    }
    if (!set && first !== code) {
      setFirst(null);
      setPin('');
      setError(t('vault.mismatch'));
      return;
    }
    setBusy(true);
    try {
      const state = set
        ? await api.post<VaultState>('/admin/vault/unlock', { pin: code })
        : await api.put<VaultState>('/admin/vault/pin', { pin: code });
      qc.setQueryData(['vault'], state);
      // Pages behind the vault may have failed while it was shut: load them again.
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'vault' });
    } catch (err) {
      setPin('');
      setFirst(null);
      const minutes = (err instanceof ApiError &&
        (err.details as { minutes?: number } | undefined)?.minutes) as number | undefined;
      setError(minutes ? t('login.locked', { n: minutes }) : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const press = (digit: string) => {
    if (busy || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(null);
    if (next.length === 4) void finish(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') setPin((v) => v.slice(0, -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const title = set
    ? t('vault.title')
    : first === null
      ? t('vault.createTitle')
      : t('vault.repeat');
  const text = set ? t('vault.text') : t('vault.createText');

  return (
    <div className={cn('flex justify-center', compact ? 'py-2' : 'py-10')}>
      <div className="w-full max-w-sm rounded-[2rem] bg-surface p-6 text-center shadow-card">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white">
          {set ? <LockKeyhole className="size-7" /> : <ShieldCheck className="size-7" />}
        </span>
        <h2 className="mt-4 text-xl font-bold tracking-tight">{title}</h2>
        <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{text}</p>
        <div
          className="mt-5 flex justify-center gap-3"
          aria-label={t('vault.entered', { n: pin.length })}
        >
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={cn(
                'size-4 rounded-full border-2 border-brand-600',
                i < pin.length && 'bg-brand-600',
              )}
            />
          ))}
        </div>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-late-soft px-3.5 py-2.5 text-sm font-medium text-rose-800"
          >
            {error}
          </p>
        )}
        <div className="mx-auto mt-5 grid max-w-xs grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) =>
            k === '' ? (
              <span key="blank" />
            ) : (
              <button
                key={k}
                type="button"
                disabled={busy}
                onClick={() => (k === 'del' ? setPin((v) => v.slice(0, -1)) : press(k))}
                aria-label={k === 'del' ? t('login.erase') : k}
                className="flex h-14 items-center justify-center rounded-2xl bg-paper-2 font-display text-2xl font-bold text-ink disabled:opacity-50"
              >
                {k === 'del' ? <Delete className="size-6" aria-hidden /> : k}
              </button>
            ),
          )}
        </div>
        {!set && <p className="mt-5 text-xs text-muted">{t('vault.createNote')}</p>}
      </div>
    </div>
  );
}
