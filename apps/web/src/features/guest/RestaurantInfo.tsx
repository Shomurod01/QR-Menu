import { Clock3, MapPin, Phone, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { cn } from '@/lib/cn';

/** "@navroz", "navroz" or a full link → a link to the profile. */
function socialUrl(value: string, base: string): string {
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  return `${base}${v.replace(/^@/, '').replace(/^(www\.)?(instagram\.com|t\.me)\//i, '')}`;
}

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

function Row({ icon, children, href }: { icon: ReactNode; children: ReactNode; href?: string }) {
  const body = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        {icon}
      </span>
      <span className="min-w-0 break-words">{children}</span>
    </>
  );
  const cls = 'flex items-center gap-3 py-1.5 text-sm font-semibold text-ink-2';
  return href ? (
    <a
      href={href}
      target={href.startsWith('http') ? '_blank' : undefined}
      rel="noreferrer"
      className={cn(cls, 'hover:text-brand-700')}
    >
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Address, hours, phone and social links, under the menu. Empty fields are left out. */
export function RestaurantInfo({ className }: { className?: string }) {
  const t = useT();
  const { data: r } = useRestaurant();
  if (!r || !(r.address || r.openHours || r.phone || r.instagram || r.telegram)) return null;

  return (
    <section className={cn('rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line', className)}>
      <h2 className="mb-1 font-display text-base font-bold">{r.name}</h2>
      {r.address && (
        <Row
          icon={<MapPin className="size-4" />}
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.address}`)}`}
        >
          {r.address}
        </Row>
      )}
      {r.openHours && (
        <Row icon={<Clock3 className="size-4" />}>
          {t('guest.info.hours')}: {r.openHours}
        </Row>
      )}
      {r.phone && (
        <Row icon={<Phone className="size-4" />} href={`tel:${r.phone.replace(/[^\d+]/g, '')}`}>
          {r.phone}
        </Row>
      )}
      {(r.instagram || r.telegram) && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          {r.instagram && (
            <a
              href={socialUrl(r.instagram, 'https://instagram.com/')}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-3 py-2.5 text-sm font-bold text-white"
            >
              <InstagramIcon className="size-4" /> Instagram
            </a>
          )}
          {r.telegram && (
            <a
              href={socialUrl(r.telegram, 'https://t.me/')}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#229ED9] px-3 py-2.5 text-sm font-bold text-white"
            >
              <Send className="size-4" /> Telegram
            </a>
          )}
        </div>
      )}
    </section>
  );
}
