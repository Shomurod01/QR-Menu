import type { MeDto } from '@qr-menu/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { LanguageSwitcher, Logo } from '@/components/domain';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { PageLoader } from '@/components/ui/misc';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { api } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { unlockAudio } from '@/lib/sound';
import { homeFor, useMe } from './auth';

export function LoginPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const { data: me, isLoading } = useMe();
  const { data: restaurant } = useRestaurant();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isLoading) return <PageLoader />;
  if (me) return <Navigate to={homeFor(me.role)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    void unlockAudio(); // This tap also lets the staff screens play call alerts.
    setSubmitting(true);
    setError(null);
    try {
      const user = await api.post<MeDto>('/auth/login', { username: username.trim(), password });
      qc.setQueryData(['me'], user);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/staff' ? from : homeFor(user.role), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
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
            <div className="relative mb-8 h-40 overflow-hidden rounded-[1.8rem] bg-mesh shadow-float lg:hidden">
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
            <form onSubmit={submit} className="mt-8 space-y-4">
              <Field label={t('login.username')}>
                {(id) => (
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" />
                    <Input
                      id={id}
                      autoComplete="username"
                      autoCapitalize="none"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                )}
              </Field>
              <Field label={t('login.password')}>
                {(id) => (
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" />
                    <Input
                      id={id}
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                )}
              </Field>
              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-late-soft px-3.5 py-2.5 text-sm font-medium text-rose-800"
                >
                  {error}
                </p>
              )}
              <Button type="submit" block size="lg" variant="brand" loading={submitting}>
                {t('login.submit')}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
