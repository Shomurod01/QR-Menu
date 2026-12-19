import { describe, expect, it } from 'vitest';
import { clientIp } from '../src/lib/client-ip.js';

// Chains as Render delivered them (captured 2026-12-19).
const viaStaticSite =
  '45.153.64.11, 162.159.120.143, 162.159.120.143,74.220.48.19, 104.22.72.73, 10.29.28.37';
const direct = '45.153.64.11, 162.158.94.231, 10.29.14.56';

describe('clientIp', () => {
  it('finds the visitor behind the static site and Cloudflare', () => {
    expect(clientIp(viaStaticSite, '127.0.0.1')).toBe('45.153.64.11');
  });

  it('finds the visitor on the direct address', () => {
    expect(clientIp(direct, '127.0.0.1')).toBe('45.153.64.11');
  });

  it('ignores addresses the visitor made up', () => {
    expect(clientIp(`6.6.6.6, 1.2.3.4, ${viaStaticSite}`, '127.0.0.1')).toBe('45.153.64.11');
    expect(clientIp(`6.6.6.6, ${direct}`, '127.0.0.1')).toBe('45.153.64.11');
  });

  it('falls back to the socket address without the header', () => {
    expect(clientIp(undefined, '127.0.0.1')).toBe('127.0.0.1');
  });
});
