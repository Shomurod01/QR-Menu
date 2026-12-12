import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Hourglass, QrCode } from 'lucide-react';
import { LanguageSwitcher } from '@/components/domain';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/misc';
import { useT } from '@/i18n';
import { ApiError } from '@/lib/api';
import { guestApi } from './api';
import { useGuestStore, useTableCart } from './store';
import { useNightTheme } from '@/lib/hooks';

/**
 * Landing point of the printed QR code (/t/:code). Joins (or opens) the table session —
 * the guest never types a table number — then forwards to the menu.
 */
export function TableEntryPage() {
  useNightTheme();
  const { code = '' } = useParams();
  const t = useT();
  const navigate = useNavigate();
  const { deviceId, tableCode, setTable, preorderCodes } = useGuestStore();
  const clearCart = useTableCart((s) => s.clear);
  const [state, setState] = useState<'loading' | 'not-open' | 'invalid' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const join = async () => {
      try {
        const res = await guestApi.join(code, deviceId);
        if (cancelled) return;
        if (tableCode !== code) clearCart();
        setTable(code, res.sessionToken);
        // Pre-orders placed from this phone are linked to the table automatically.
        for (const c of preorderCodes)
          await guestApi.linkPreorder(res.sessionToken, c).catch(() => undefined);
        navigate('/menu', { replace: true });
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.code === 'TABLE_NOT_OPEN') {
          setState('not-open');
          timer = setTimeout(join, 8000); // keep checking until the waiter opens the table
        } else if (e instanceof ApiError && e.status === 404) setState('invalid');
        else setState('error');
      }
    };
    void join();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  if (!code) return <Navigate to="/" replace />;

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <div className="flex justify-end p-4">
        <LanguageSwitcher />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-8 pb-24 text-center">
        {state === 'loading' && (
          <>
            <Spinner className="size-8" />
            <p className="mt-4 font-semibold text-muted">{t('guest.entry.joining')}</p>
          </>
        )}
        {state === 'not-open' && (
          <>
            <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-600">
              <Hourglass className="size-8" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">
              {t('guest.entry.notOpenTitle')}
            </h1>
            <p className="mt-2 max-w-xs text-muted">{t('guest.entry.notOpenText')}</p>
            <Spinner className="mt-6" />
          </>
        )}
        {(state === 'invalid' || state === 'error') && (
          <>
            <div className="flex size-16 items-center justify-center rounded-3xl bg-late-soft text-late">
              <QrCode className="size-8" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">
              {state === 'invalid' ? t('guest.entry.invalidTitle') : t('errors.generic')}
            </h1>
            <p className="mt-2 max-w-xs text-muted">{t('guest.entry.invalidText')}</p>
            <Button className="mt-6" variant="secondary" onClick={() => window.location.reload()}>
              {t('common.retry')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
