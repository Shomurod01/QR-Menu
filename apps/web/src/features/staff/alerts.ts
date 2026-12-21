import type { AlertPayload } from '@qr-menu/shared';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/i18n';
import { playTone, resumeAudio, unlockAudio, vibrate } from '@/lib/sound';
import { useCallAlarm } from './CallAlarm';
import { PATHS } from '@/lib/paths';

/**
 * Turns realtime alerts into sound, vibration, an in-app toast and (when allowed)
 * a system notification — section 6: "tovush yoki tebranish bilan xabar keladi".
 */
export function useStaffAlerts() {
  const t = useT();

  useEffect(() => {
    // "click", not "pointerdown": on touch screens only a finished tap lets a page play sound.
    const unlock = () => void unlockAudio();
    const onVisible = () => {
      if (!document.hidden) resumeAudio();
    };
    window.addEventListener('click', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return useCallback(
    (a: AlertPayload) => {
      const table =
        a.tableNumber != null ? t('common.tableN', { n: a.tableNumber }) : t('alerts.noTable');
      let title: string;
      let tone: Parameters<typeof playTone>[0];
      switch (a.kind) {
        case 'NEW_ORDER':
          title = t('alerts.newOrder', { table });
          tone = 'order';
          break;
        case 'ORDER_READY':
          title = t('alerts.orderReady', { table });
          tone = 'ready';
          break;
        case 'CALL':
          title =
            a.callType === 'BILL'
              ? t('alerts.billRequested', { table })
              : t('alerts.waiterCalled', { table });
          tone = 'call';
          break;
        case 'DELAY':
          title = a.level === 'LATE' ? t('alerts.late', { table }) : t('alerts.warning', { table });
          tone = 'late';
          break;
        case 'PREORDER':
          title = t('alerts.preorder');
          tone = 'order';
          break;
        case 'SUMMON':
          title = t('alerts.summon', { table });
          tone = 'alarm';
          break;
        case 'TABLE_FREED':
          title = t('alerts.tableFreed', { table });
          tone = 'ready';
          break;
      }
      if (a.kind === 'PREORDER') {
        // A pre-order waits for the admin's yes or no: ring until someone opens it.
        useCallAlarm.getState().ring({
          key: `preorder-${Date.now()}`,
          title,
          bill: false,
          href: PATHS.adminPreorders,
        });
      } else if (a.kind === 'CALL' || a.kind === 'SUMMON') {
        // Guest calls ring loudly and repeat until someone taps "seen" (see CallAlarm).
        useCallAlarm.getState().ring({
          key: `${a.tableId}-${a.callType ?? a.kind}`,
          title,
          bill: a.callType === 'BILL',
        });
      } else {
        playTone(tone);
      }
      vibrate(a.kind === 'DELAY' || a.kind === 'CALL' ? [200, 100, 200] : 200);
      if (a.kind === 'TABLE_FREED') toast.success(title);
      else if (a.kind === 'DELAY' && a.level === 'LATE') toast.error(title);
      else if (a.kind === 'DELAY') toast.warning(title);
      else toast(title);

      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, {
          tag: `${a.kind}-${a.orderId ?? a.tableId}`,
          icon: '/favicon.svg',
        });
      }
    },
    [t],
  );
}

export function useNotificationPermission() {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? Notification.permission : 'denied',
  );
  const request = async () => {
    if (!supported) return;
    void unlockAudio();
    setPermission(await Notification.requestPermission());
  };
  return { supported, permission, request };
}
