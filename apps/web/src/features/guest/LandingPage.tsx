import { CalendarClock, QrCode } from 'lucide-react';
import { Link } from 'react-router';
import { LanguageSwitcher, Logo } from '@/components/domain';
import { Button } from '@/components/ui/Button';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT, type TKey } from '@/i18n';

const STEPS: TKey[] = [
  'landing.steps.s1',
  'landing.steps.s2',
  'landing.steps.s3',
  'landing.steps.s4',
  'landing.steps.s5',
  'landing.steps.s6',
];

export function LandingPage() {
  const t = useT();
  const { data: restaurant } = useRestaurant();

  return (
    <div className="min-h-dvh bg-paper bg-ornament">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo name={restaurant?.name} className="text-lg" />
        <LanguageSwitcher />
      </header>

      <main className="mx-auto max-w-6xl px-5">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200">
              <QrCode className="size-3.5" /> {t('landing.kicker')}
            </p>
            <h1 className="mt-5 font-display text-[40px] leading-[1.05] font-bold tracking-tight sm:text-6xl">
              {t('landing.title')}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2">{t('landing.subtitle')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/preorder">
                <Button size="xl" variant="brand" icon={<CalendarClock className="size-5" />}>
                  {t('landing.preorder')}
                </Button>
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            <div
              className="absolute -inset-6 -z-0 rounded-[3rem] bg-gradient-to-br from-brand-200/70 via-brand-50 to-lapis-100 blur-2xl"
              aria-hidden
            />
            <div className="relative rounded-[2.5rem] border-[10px] border-brand-100 bg-paper-2 p-4 shadow-float">
              <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-ink/15" />
              <p className="font-display text-xl font-bold tracking-tight">
                {restaurant?.name ?? 'Choyxona'}
              </p>
              <p className="text-xs font-semibold text-muted">
                {t('common.tableN', { n: 12 })} · Terrasa
              </p>
              <div className="mt-4 space-y-2.5">
                {[
                  ['🍛', 'Toshkent oshi', '45 000'],
                  ['🍢', "Qo'y go'shti shashlik", '55 000'],
                  ['🥗', 'Achchiq-chuchuk', '24 000'],
                ].map(([e, n, p]) => (
                  <div
                    key={n}
                    className="flex items-center gap-3 rounded-2xl bg-surface p-2.5 shadow-card"
                  >
                    <span className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 text-2xl">
                      {e}
                    </span>
                    <span className="flex-1 text-sm font-bold">{n}</span>
                    <span className="text-sm font-extrabold tabular">{p}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex h-12 items-center justify-between rounded-2xl bg-brand-grad shadow-glow px-4 text-sm font-bold text-white">
                <span>{t('guest.cart.view')} · 3</span>
                <span className="tabular">124 000</span>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-20">
          <h2 className="font-display text-3xl font-bold tracking-tight">
            {t('landing.howTitle')}
          </h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((k, i) => (
              <li
                key={k}
                className="flex gap-3 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-grad text-sm font-bold text-white tabular">
                  {i + 1}
                </span>
                <span className="text-sm font-medium text-ink-2">{t(k)}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
