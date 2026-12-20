/**
 * Short notification tones generated with Web Audio (no audio files to ship).
 * Browsers only allow audio after a user gesture, so `unlockAudio` is called on every tap.
 */
type Tone = 'order' | 'ready' | 'call' | 'late' | 'alarm';

const PATTERNS: Record<Tone, [freq: number, ms: number][]> = {
  order: [
    [880, 120],
    [0, 60],
    [1175, 160],
  ],
  ready: [
    [660, 120],
    [0, 50],
    [880, 120],
    [0, 50],
    [1320, 200],
  ],
  call: [
    [987, 140],
    [0, 80],
    [987, 140],
  ],
  // Loud two-tone ring for guest calls (waiter / bill); repeated until acknowledged.
  alarm: [
    [1245, 160],
    [988, 160],
    [1245, 160],
    [988, 160],
    [0, 120],
    [1245, 160],
    [988, 160],
    [1245, 160],
    [988, 220],
  ],
  late: [
    [440, 220],
    [0, 80],
    [440, 220],
    [0, 80],
    [440, 220],
  ],
};

let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** True once the browser lets us play sound (after the first tap on the page). */
export function isAudioReady(): boolean {
  return ctx?.state === 'running';
}

export function onAudioStateChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current context was asked to start but didn't: the next tap replaces it. */
let stuck = false;

function createContext(): AudioContext | null {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const created = new Ctor();
  created.onstatechange = notify;
  return created;
}

/**
 * Lets the page make sound; call it directly from a tap. Resolves to whether sound is on.
 *
 * iPhones move the context to "interrupted" after a screen lock or a phone call, and it may never
 * resume from there, so such a context is replaced by a new one inside the tap.
 */
export async function unlockAudio(): Promise<boolean> {
  if (ctx?.state === 'running') return true;
  // Safari: play alerts even when the iPhone's silent switch is on.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';

  if (ctx && (stuck || (ctx.state as string) === 'interrupted' || ctx.state === 'closed')) {
    ctx.onstatechange = null;
    if (ctx.state !== 'closed') void ctx.close().catch(() => undefined);
    ctx = null;
  }
  stuck = false;
  ctx ??= createContext();
  const current = ctx;
  if (!current) return false;

  // Without permission from the browser resume() stays pending, so don't wait for it forever.
  await Promise.race([
    current.resume().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 1000)),
  ]);
  const running = isAudioReady();
  if (current === ctx) stuck = !running;
  notify();
  return running;
}

/** Same as `unlockAudio`, with a short test signal so staff hear that alerts will be audible. */
export async function turnOnSound(): Promise<boolean> {
  const on = await unlockAudio();
  if (on) {
    playTone('ready');
    vibrate(150);
  }
  return on;
}

/** After the phone was locked or another app was open: try to continue without a tap. */
export function resumeAudio(): void {
  if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') {
    void ctx.resume().then(notify, () => undefined);
  }
}

export function playTone(tone: Tone): void {
  if (!ctx || ctx.state !== 'running') return;
  let t = ctx.currentTime;
  for (const [freq, ms] of PATTERNS[tone]) {
    if (freq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const loud = tone === 'alarm';
      osc.type = loud ? 'square' : 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(loud ? 0.35 : 0.25, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + ms / 1000 + 0.02);
    }
    t += ms / 1000;
  }
}

/** Phone vibration is switched off: the owner asked for no shaking on any screen. Sound stays. */
export function vibrate(_pattern: number | number[]): void {}
