/** Contact details as the admin typed them, turned into links for guests. */

const isWebLink = (v: string) => /^https?:\/\//i.test(v);

/** "@navroz", "navroz", "instagram.com/navroz" or a full link → the profile's address. */
export function profileUrl(value: string, site: 'instagram.com' | 't.me'): string {
  const v = value.trim();
  if (isWebLink(v)) return v;
  const name = v.replace(/^(www\.)?(instagram\.com|t\.me|telegram\.me)\//i, '').replace(/^@/, '');
  return `https://${site}/${name}`;
}

/** A pasted map link as it is; otherwise a map search for the place name, or name and address. */
export function mapUrl(r: { name: string; address: string; mapPlace: string }): string {
  const place = r.mapPlace.trim();
  if (isWebLink(place)) return place;
  const query = place || [r.name, r.address].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
