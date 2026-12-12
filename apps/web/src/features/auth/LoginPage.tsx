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
    setSubmitting(true);
    setError(null);
    try {
      const user = await api.post<MeDto>('/auth/login', { username: username.trim(), password });
      qc.setQueryData(['me'], user);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : homeFor(user.role), { replace: true });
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
        <Logo className="relative text-lg text-white" name={restaurant?.name} />
        <div className="relative mt-auto max-w-md">
          <h2 className="font-display text-4xl leading-tight font-bold tracking-tight">
            {t('login.sideTitle')}
          </h2>
          <p className="mt-4 text-white/70">{t('login.sideText')}</p>
        </div>
      </div>

      <div className="flex flex-col bg-paper px-6 py-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:invisible">
            <Logo name={restaurant?.name} />
          </Link>
          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <div className="relative mb-8 h-40 overflow-hidden rounded-[1.8rem] bg-mesh shadow-float lg:hidden">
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
          <h1 className="font-display text-4xl font-extrabold tracking-tight">
            {t('login.title')}
          </h1>
          <p className="mt-1.5 text-muted">{t('login.subtitle')}</p>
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
          <div className="mt-8 rounded-2xl border border-dashed border-line p-4 text-xs text-muted">
            <p className="font-bold text-ink-2">{t('login.demo')}</p>
            <p className="mt-1 font-mono">
              admin / admin123 · ali / waiter123 · kitchen / kitchen123
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
