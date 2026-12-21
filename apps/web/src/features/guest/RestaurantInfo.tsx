import type { RestaurantInfoDto } from '@qr-menu/shared';
import { Clock3, MapPin, Phone, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { TeaSet } from '@/components/Dasturxon';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { mapUrl, profileUrl, telUrl } from '@/lib/contacts';

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      aria-hidden
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-trim ring-1 ring-trim/50">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-medium text-white/75">{label}</dt>
        <dd className="text-[15px] leading-snug font-bold break-words">{children}</dd>
      </div>
    </div>
  );
}

type ContactDetails = Pick<
  RestaurantInfoDto,
  'name' | 'address' | 'openHours' | 'phone' | 'instagram' | 'telegram' | 'mapPlace'
>;

const ACTION =
  'flex h-12 min-w-0 flex-1 basis-28 items-center justify-center gap-2 rounded-full px-3 text-sm font-bold whitespace-nowrap';

/**
 * The menu's back cover: address, hours, phone and social links on teal with the girih lattice.
 * Empty fields are left out.
 */
export function RestaurantInfo({
  className,
  preview,
}: {
  className?: string;
  /** Unsaved details from the settings form, to show the admin what guests will see. */
  preview?: ContactDetails;
}) {
  const t = useT();
  const { data } = useRestaurant();
  const r: ContactDetails | undefined = preview ?? data;
  if (!r) return null;
  const hasMap = Boolean(r.address || r.mapPlace);
  if (!(hasMap || r.openHours || r.phone || r.instagram || r.telegram)) return null;

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-[1.75rem] bg-mesh text-white shadow-card',
        className,
      )}
    >
      {/* Quiets the lattice behind the text, so it stays easy to read. */}
      <span
        className="absolute inset-0 bg-linear-to-r from-brand-700/90 via-brand-700/70 to-brand-700/10"
        aria-hidden
      />
      <TeaSet className="pointer-events-none absolute top-4 right-4 w-25 text-trim" />
      <div className="relative p-5">
        <h2 className="pr-28 font-brand text-[22px] leading-tight font-semibold tracking-tight">
          {r.name}
        </h2>
        <dl className="mt-5 grid gap-4">
          {r.address && (
            <Row icon={<MapPin className="size-5" />} label={t('guest.info.address')}>
              {r.address}
            </Row>
          )}
          {r.openHours && (
            <Row icon={<Clock3 className="size-5" />} label={t('guest.info.hours')}>
              <span className="tabular">{r.openHours}</span>
            </Row>
          )}
          {r.phone && (
            <Row icon={<Phone className="size-5" />} label={t('guest.info.phone')}>
              <span className="tabular">{r.phone}</span>
            </Row>
          )}
        </dl>
        <div className="mt-5 flex flex-wrap gap-2">
          {r.phone && (
            <a href={telUrl(r.phone)} className={cn(ACTION, 'bg-accent-500 text-on-accent')}>
              <Phone className="size-4.5 shrink-0" aria-hidden /> {t('guest.info.call')}
            </a>
          )}
          {hasMap && (
            <a
              href={mapUrl(r)}
              target="_blank"
              rel="noreferrer"
              className={cn(ACTION, 'bg-white text-night')}
            >
              <MapPin className="size-4.5 shrink-0 text-brand-600" aria-hidden />{' '}
              {t('guest.info.map')}
            </a>
          )}
          {r.instagram && (
            <a
              href={profileUrl(r.instagram, 'instagram.com')}
              target="_blank"
              rel="noreferrer"
              className={cn(ACTION, 'bg-white/10 text-white ring-1 ring-trim/60')}
            >
              <InstagramIcon className="size-4.5 shrink-0 text-trim" /> Instagram
            </a>
          )}
          {r.telegram && (
            <a
              href={profileUrl(r.telegram, 't.me')}
              target="_blank"
              rel="noreferrer"
              className={cn(ACTION, 'bg-white/10 text-white ring-1 ring-trim/60')}
            >
              <Send className="size-4.5 shrink-0 text-trim" aria-hidden /> Telegram
            </a>
          )}
        </div>
      </div>
      <div className="relative h-3.5 bg-jiyak" aria-hidden />
    </section>
  );
}
