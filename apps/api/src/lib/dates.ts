/**
 * Day boundaries are computed in the server's local time zone.
 * Run the server with TZ set to the restaurant's zone (e.g. TZ=Asia/Tashkent).
 */
export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}

/** Parses YYYY-MM-DD as a local date; falls back to today. */
export function parseLocalDate(value?: string): Date {
  if (!value) return startOfDay(new Date());
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function toLocalDateString(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
