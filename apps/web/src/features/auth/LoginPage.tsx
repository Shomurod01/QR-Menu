import type { Locale, MeDto } from '@qr-menu/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Delete } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { LanguageSwitcher, Logo } from '@/components/domain';
import { PageLoader } from '@/components/ui/misc';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useLocaleStore, useT } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useErrorMessage } from '@/lib/errors';
import { unlockAudio } from '@/lib/sound';
import { homeFor, isLoginPath, useMe } from './auth';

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
  const [submitting, setSubmitting] = useState(false);

  if (isLoading) return <PageLoader />;
  if (me) return <Navigate to={homeFor(me.role)} replace />;

  const signIn = async (code: string) => {
    setSubmitting(true);
    setError(null);
    try {
      const user = await api.post<MeDto>('/auth/login', { pin: code });
      qc.setQueryData(['me'], user);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && !isLoginPath(from) ? from : homeFor(user.role), { replace: true });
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
        <div
          className="absolute -top-24 -left-24 size-96 rounded-full bg-brand-600/25 blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -right-20 -bottom-32 size-96 rounded-full bg-lapis-600/25 blur-3xl"
          aria-hidden
        />
        <img
          src="/ornament/suzani-medallion.svg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-28 size-[28rem] opacity-[0.14]"
        />
        <Logo className="relative text-lg text-white" name={restaurant?.name} />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0b3d91]/85 via-[#0d47a1]/45 to-transparent"
          aria-hidden
        />
        <div className="relative mt-auto max-w-md">
          <h2 className="font-display text-4xl leading-tight font-bold tracking-tight">
            {t('login.sideTitle')}
          </h2>
          <p className="mt-4 text-lg text-white/90">{t('login.sideText')}</p>
        </div>
      </div>

      <div className="relative isolate flex flex-col overflow-hidden bg-paper px-6 py-6">
        {/* Decoration: soft blue washes, an Uzbek ornamental band and a faint suzani medallion. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-40 -right-40 size-[28rem] rounded-full bg-brand-100 blur-3xl" />
          <div className="absolute -bottom-48 -left-40 size-[30rem] rounded-full bg-lapis-100/80 blur-3xl" />
          <div className="absolute inset-x-0 top-0 h-7 bg-[url('/ornament/border-band.svg')] bg-repeat-x opacity-70" />
          <div className="absolute inset-x-0 bottom-0 h-7 bg-[url('/ornament/border-band.svg')] bg-repeat-x opacity-70" />
          <img
            src="/ornament/suzani-medallion-blue.svg"
            alt=""
            className="absolute -right-32 -bottom-32 size-[26rem] opacity-[0.12]"
          />
          <img
            src="/ornament/suzani-medallion-blue.svg"
            alt=""
            className="absolute -top-24 -left-24 size-64 opacity-[0.08]"
          />
        </div>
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
                src="/ornament/suzani-medallion.svg"
                alt=""
                aria-hidden
                className="absolute -top-10 -right-10 size-52 opacity-30"
              />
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
