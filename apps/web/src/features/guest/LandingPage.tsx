import { ArrowRight, CalendarClock, QrCode } from 'lucide-react';
import { Link } from 'react-router';
import { Dasturxon } from '@/components/Dasturxon';
import { LanguageSwitcher, LogoMark } from '@/components/domain';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT, type TKey } from '@/i18n';
import { RestaurantInfo } from './RestaurantInfo';
import { PATHS } from '@/lib/paths';

const STEPS: TKey[] = [
  'landing.steps.s1',
  'landing.steps.s2',
  'landing.steps.s3',
  'landing.steps.s4',
  'landing.steps.s5',
  'landing.steps.s6',
];

/** The restaurant's front door: a teal cover with girih lattice, then how ordering works. */
export function LandingPage() {
  const t = useT();
  const { data: restaurant } = useRestaurant();

  return (
    <div className="min-h-dvh">
      <section className="relative overflow-hidden rounded-b-[2.5rem] bg-mesh text-white">
        <div className="relative mx-auto flex min-h-[78dvh] max-w-xl flex-col px-5 pt-5 pb-8">
          <header className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <LogoMark className="size-10 rounded-[0.8rem] ring-2 ring-trim/70" />
              <span className="truncate font-brand text-base font-semibold">
                {restaurant?.name ?? ''}
              </span>
            </div>
            <LanguageSwitcher tone="dark" />
          </header>

          <Dasturxon className="mx-auto mt-auto w-full max-w-xs pt-8 text-trim" />

          <div className="mt-auto pt-8">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-trim ring-1 ring-trim/40">
              <QrCode className="size-3.5" /> {t('landing.kicker')}
            </p>
            <h1 className="mt-5 font-brand text-[31px] leading-[1.15] font-semibold tracking-tight">
              {t('landing.title')}
            </h1>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-white/85">
              {t('landing.subtitle')}
            </p>
            <Link
              to={PATHS.preorder}
              className="mt-8 inline-flex h-14 items-center gap-3 rounded-full bg-white pr-2 pl-6 text-base font-bold text-night shadow-float"
            >
              <CalendarClock className="size-5 text-brand-600" />
              {t('landing.preorder')}
              <span className="flex size-10 items-center justify-center rounded-full bg-accent-500 text-on-accent">
                <ArrowRight className="size-5" />
              </span>
            </Link>
          </div>
        </div>
        <div className="h-3.5 bg-jiyak" aria-hidden />
      </section>

      <main className="mx-auto max-w-xl px-5 pt-10 pb-12">
        <h2 className="font-brand text-[22px] leading-tight font-semibold tracking-tight">
          {t('landing.howTitle')}
        </h2>
        <ol className="mt-5 grid gap-3">
          {STEPS.map((k, i) => (
            <li
              key={k}
              className="flex items-center gap-3.5 rounded-3xl bg-surface p-4 shadow-card"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-600 font-brand text-sm font-semibold text-white tabular">
                {i + 1}
              </span>
              <span className="text-[15px] font-medium text-ink-2">{t(k)}</span>
            </li>
          ))}
        </ol>
        <RestaurantInfo className="mt-8" />
      </main>
    </div>
  );
}
