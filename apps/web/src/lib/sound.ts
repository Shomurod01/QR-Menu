/**
 * Short notification tones generated with Web Audio (no audio files to ship).
 * Browsers only allow audio after a user gesture, so `unlockAudio` is called on first tap.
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

export function unlockAudio(): void {
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    ctx.onstatechange = notify;
  }
  if (ctx.state === 'suspended') void ctx.resume().then(notify);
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

export function vibrate(pattern: number | number[]): void {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}
