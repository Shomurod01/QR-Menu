import type { FastifyBaseLogger } from 'fastify';

/** Opening hours kept awake, restaurant time (Asia/Tashkent): from 06:00 until 02:00. */
const WAKE_HOUR = 6;
const SLEEP_HOUR = 2;

const hourFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Tashkent',
});

export function isAwakeHour(now: Date): boolean {
  const hour = Number(hourFormat.format(now));
  return hour >= WAKE_HOUR || hour < SLEEP_HOUR;
}

/**
 * Render's free plan stops a service after 15 minutes without requests, and the next guest then
 * waits for it to start. Requesting our own public URL keeps it running during opening hours. It
 * rests at night because all free services of the workspace share 750 running hours a month, and
 * going over suspends every one of them. `.github/workflows/wake.yml` wakes it in the morning.
 */
export function startKeepAwake(
  publicUrl: string | undefined,
  log: FastifyBaseLogger,
  intervalMs = 10 * 60_000,
): () => void {
  if (!publicUrl) return () => undefined;
  const timer = setInterval(() => {
    if (!isAwakeHour(new Date())) return;
    fetch(`${publicUrl}/api/health`, { signal: AbortSignal.timeout(30_000) }).catch((err) =>
      log.warn({ err }, 'keep-awake request failed'),
    );
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
