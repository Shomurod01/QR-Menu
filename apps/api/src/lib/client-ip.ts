import { isIP } from 'node:net';

/**
 * The visitor's real address, for rate limiting.
 *
 * Every proxy in front of the API appends to X-Forwarded-For, so the trustworthy part of the list
 * is on the right; anything on the left was sent by the visitor and can be made up. We walk from
 * the right past our own infrastructure and take the first other address:
 *   guest → Cloudflare → Render static site (navroz.onrender.com) → Cloudflare → Render → API
 */
const INFRASTRUCTURE = [
  // Cloudflare, https://www.cloudflare.com/ips-v4/
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
  // Render (its static-site proxy and outbound addresses)
  '74.220.48.0/20',
  '216.24.56.0/21',
  // Private and loopback networks
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '127.0.0.0/8',
].map((cidr) => {
  const [base, bits] = cidr.split('/');
  const mask = Number(bits) === 0 ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return { net: (toInt(base!) & mask) >>> 0, mask };
});

function toInt(ip: string): number {
  return ip.split('.').reduce((n, part) => ((n << 8) | Number(part)) >>> 0, 0);
}

function isInfrastructure(ip: string): boolean {
  if (isIP(ip) !== 4) return ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd');
  const n = toInt(ip);
  return INFRASTRUCTURE.some(({ net, mask }) => (n & mask) >>> 0 === net);
}

export function clientIp(forwardedFor: string | string[] | undefined, socketIp: string): string {
  const header = Array.isArray(forwardedFor) ? forwardedFor.join(',') : (forwardedFor ?? '');
  const chain = header
    .split(',')
    .map((s) => s.trim().replace(/^::ffff:/, ''))
    .filter((s) => isIP(s) !== 0);
  for (let i = chain.length - 1; i >= 0; i--) {
    if (!isInfrastructure(chain[i]!)) return chain[i]!;
  }
  return chain[0] ?? socketIp;
}
