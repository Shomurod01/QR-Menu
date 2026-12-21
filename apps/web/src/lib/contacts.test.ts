import { describe, expect, it } from 'vitest';
import { mapUrl, profileUrl, telUrl } from './contacts';

describe('guest contact links', () => {
  it('accept a username or any form of the link', () => {
    for (const v of ['@navroz', 'navroz', 'instagram.com/navroz', ' www.instagram.com/navroz '])
      expect(profileUrl(v, 'instagram.com')).toBe('https://instagram.com/navroz');
    expect(profileUrl('t.me/navroz', 't.me')).toBe('https://t.me/navroz');
    expect(profileUrl('https://t.me/+abc', 't.me')).toBe('https://t.me/+abc');
  });
  it('open the pasted map link, or search for the place', () => {
    const r = { name: 'Navroʻz', address: 'Chust' };
    expect(mapUrl({ ...r, mapPlace: 'https://maps.app.goo.gl/x' })).toBe(
      'https://maps.app.goo.gl/x',
    );
    expect(mapUrl({ ...r, mapPlace: 'Chust bozori' })).toContain('query=Chust%20bozori');
    expect(mapUrl({ ...r, mapPlace: '' })).toContain(encodeURIComponent('Navroʻz, Chust'));
    expect(mapUrl({ ...r, mapPlace: 'javascript:alert(1)' })).toMatch(/^https:/);
  });
  it('dial digits only', () => {
    expect(telUrl('+998 90 123-45-67')).toBe('tel:+998901234567');
  });
});
