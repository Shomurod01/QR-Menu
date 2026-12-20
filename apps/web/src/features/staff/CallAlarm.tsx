import { BellRing, CalendarClock, ReceiptText, Volume2, VolumeX } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useEffect, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { create } from 'zustand';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n';
import { isAudioReady, onAudioStateChange, playTone, turnOnSound, vibrate } from '@/lib/sound';

export interface RingingCall {
  key: string;
  title: string;
  bill: boolean;
  /** Page to open when the alarm is acknowledged (a new pre-order opens the pre-order list). */
  href?: string;
}

interface AlarmState {
  calls: RingingCall[];
  ring: (call: RingingCall) => void;
  dismiss: (key: string) => void;
  dismissAll: () => void;
}

/** Guest calls (waiter / bill) that keep ringing until a staff member taps "seen". */
export const useCallAlarm = create<AlarmState>((set) => ({
  calls: [],
  ring: (call) => set((s) => ({ calls: [...s.calls.filter((c) => c.key !== call.key), call] })),
  dismiss: (key) => set((s) => ({ calls: s.calls.filter((c) => c.key !== key) })),
  dismissAll: () => set({ calls: [] }),
}));

const REPEAT_MS = 3000;
const GIVE_UP_MS = 90_000;

function useAudioReady() {
  return useSyncExternalStore(onAudioStateChange, isAudioReady, () => false);
}

/**
 * Staff overlay: a loud repeating ring plus a big card for every open guest call, and a bar
 * asking to turn sound on while the browser still blocks audio.
 */
export function CallAlarm() {
  const t = useT();
  const calls = useCallAlarm((s) => s.calls);
  const dismiss = useCallAlarm((s) => s.dismiss);
  const dismissAll = useCallAlarm((s) => s.dismissAll);
  const audioReady = useAudioReady();
  const navigate = useNavigate();
  const ringing = calls.length > 0;

  useEffect(() => {
    if (!ringing) return;
    const ring = () => {
      playTone('alarm');
      vibrate([400, 150, 400, 150, 400]);
    };
    ring();
    const timer = window.setInterval(ring, REPEAT_MS);
    const stop = window.setTimeout(() => window.clearInterval(timer), GIVE_UP_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [ringing]);

  return (
    <>
      {!audioReady && (
        <button
          type="button"
          onClick={async () => {
            if (await turnOnSound()) toast.success(t('alerts.soundReady'));
            else toast.error(t('alerts.soundBlocked'));
          }}
          className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-amber-300 px-4 py-2 text-sm font-bold text-ink"
        >
          <VolumeX className="size-4" aria-hidden />
          {t('alerts.soundOff')}
          <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-0.5 text-xs text-white">
            <Volume2 className="size-3.5" aria-hidden />
            {t('alerts.soundOn')}
          </span>
        </button>
      )}

      {ringing && (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="fixed inset-0 z-[70] flex flex-col justify-end bg-ink/55 p-4 backdrop-blur-sm sm:items-center sm:justify-center"
        >
          <div className="w-full max-w-md space-y-2.5">
            {calls.map((c) => (
              <div key={c.key} className="rounded-3xl bg-surface p-4 shadow-float animate-pop">
                <div className="flex items-center gap-3">
                  <span className="flex size-12 shrink-0 animate-pulse items-center justify-center rounded-2xl bg-late-soft text-rose-700">
                    {c.href ? (
                      <CalendarClock className="size-6" />
                    ) : c.bill ? (
                      <ReceiptText className="size-6" />
                    ) : (
                      <BellRing className="size-6" />
                    )}
                  </span>
                  <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">{c.title}</p>
                </div>
                <Button
                  block
                  size="lg"
                  variant="brand"
                  className="mt-3"
                  onClick={() => {
                    dismiss(c.key);
                    if (c.href) navigate(c.href);
                  }}
                >
                  {c.href ? t('alerts.open') : t('alerts.acknowledge')}
                </Button>
              </div>
            ))}
            {calls.length > 1 && (
              <Button block size="lg" variant="secondary" onClick={dismissAll}>
                {t('alerts.acknowledgeAll')}
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
