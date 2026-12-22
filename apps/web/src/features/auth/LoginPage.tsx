import type { Locale, MeDto } from '@qr-menu/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Delete } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { Dasturxon } from '@/components/Dasturxon';
import { LanguageSwitcher, Logo } from '@/components/domain';
import { PageLoader } from '@/components/ui/misc';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useLocaleStore, useT } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useErrorMessage } from '@/lib/errors';
import { unlockAudio } from '@/lib/sound';
import { homeFor, isLoginPath, useMe } from './auth';
import { takeSignedOutElsewhere } from '@/lib/signedOut';

/** `locale` switches the screen's language, for the Russian address. */
export function LoginPage({ locale }: { locale?: Locale } = {}) {
  const t = useT();
  const setLocale = useLocaleStore((s) => s.setLocale);
  useEffect(() => {
    if (locale) setLocale(locale);
  }, [locale, setLocale]);
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const { data: me, isLoading } = useMe();
  const { data: restaurant } = useRestaurant();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [replaced] = useState(takeSignedOutElsewhere);
  const [submitting, setSubmitting] = useState(false);

  if (isLoading) return <PageLoader />;
  // Back to the page the link pointed at (RequireRole sends the wrong role on to its own home).
  const from = (location.state as { from?: string } | null)?.from;
  const target = (user: MeDto) => (from && !isLoginPath(from) ? from : homeFor(user.role));
  if (me) return <Navigate to={target(me)} replace />;

  const signIn = async (code: string) => {
    setSubmitting(true);
    setError(null);
    try {
      const user = await api.post<MeDto>('/auth/login', { pin: code });
      qc.setQueryData(['me'], user);
      navigate(target(user), { replace: true });
    } catch (err) {
      setPin('');
      const minutes = (err instanceof ApiError &&
        (err.details as { minutes?: number } | undefined)?.minutes) as number | undefined;
      setError(minutes ? t('login.locked', { n: minutes }) : errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const press = (digit: string) => {
    void unlockAudio(); // These taps also let the staff screens play call alerts.
    if (submitting || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(null);
    if (next.length === 4) void signIn(next);
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-mesh p-12 text-white lg:flex lg:flex-col">
        <Dasturxon className="pointer-events-none absolute top-1/4 left-1/2 w-4/5 max-w-lg -translate-x-1/2 text-trim" />
        <Logo className="relative text-lg text-white" name={restaurant?.name} />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-brand-700 via-brand-700/40 to-transparent"
          aria-hidden
        />
        <div className="relative mt-auto max-w-md">
          <h2 className="font-display text-4xl leading-tight font-bold tracking-tight">
            {t('login.sideTitle')}
          </h2>
          <p className="mt-4 text-lg text-white/90">{t('login.sideText')}</p>
        </div>
      </div>

      <div className="relative isolate flex flex-col overflow-hidden px-6 py-6">
        <div className="absolute inset-x-0 top-0 h-3.5 bg-jiyak opacity-70" aria-hidden />
        <div className="mt-5 flex items-center justify-between">
          <Link to="/" className="lg:invisible">
            <Logo name={restaurant?.name} />
          </Link>
          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div className="rounded-[2rem] bg-surface p-6 shadow-float ring-1 ring-line sm:p-9">
            <div
              className={cn(
                'relative mb-8 h-40 overflow-hidden rounded-[1.8rem] bg-mesh shadow-float lg:hidden',
              )}
            >
              <img
                src="/art/1f35b.webp"
                alt=""
                className="absolute top-1/2 left-1/2 size-28 -translate-x-[110%] -translate-y-1/2 -rotate-12 drop-shadow-2xl"
              />
              <img
                src="/art/1f35c.webp"
                alt=""
                className="absolute top-1/2 left-1/2 size-28 -translate-y-1/2 translate-x-[5%] rotate-12 drop-shadow-2xl"
              />
              <img
                src="/art/1f375.webp"
                alt=""
                className="absolute top-3 right-4 size-12 drop-shadow-xl"
              />
            </div>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink">
              {t('login.title')}
            </h1>
            <p className="mt-1.5 text-ink-2">{t('login.subtitle')}</p>
            <div className="mt-6">
              <p className="text-lg font-bold">{t('login.enterPin')}</p>
              <div className="mt-4 flex justify-center gap-3" aria-label={t('login.pin')}>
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
              {replaced && !error && (
                <p
                  role="status"
                  className="mt-4 rounded-xl bg-warn-soft px-3.5 py-2.5 text-center text-sm font-medium text-amber-900"
                >
                  {t('login.replaced')}
                </p>
              )}
              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl bg-late-soft px-3.5 py-2.5 text-center text-sm font-medium text-rose-800"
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
                      disabled={submitting}
                      onClick={() => (k === 'del' ? setPin((v) => v.slice(0, -1)) : press(k))}
                      aria-label={k === 'del' ? t('login.erase') : k}
                      className="flex h-14 items-center justify-center rounded-2xl bg-paper-2 font-display text-2xl font-bold text-ink disabled:opacity-50"
                    >
                      {k === 'del' ? <Delete className="size-6" aria-hidden /> : k}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
