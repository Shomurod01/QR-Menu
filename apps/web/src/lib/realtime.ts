import type { AlertPayload, ClientToServerEvents, ServerToClientEvents } from '@qr-menu/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useLatest } from './hooks';
import { signedOutElsewhere } from './signedOut';

type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface Options {
  /** Guest phones authenticate with the table-session token; staff use their cookie. */
  sessionToken?: string | null;
  enabled?: boolean;
  onAlert?: (alert: AlertPayload) => void;
}

/**
 * Subscribes to server events and invalidates the affected React Query caches.
 * Events are only "something changed" signals; data is always re-read over REST.
 */
export function useRealtime({ sessionToken, enabled = true, onAlert }: Options = {}) {
  const qc = useQueryClient();
  const onAlertRef = useLatest(onAlert);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const socket: AppSocket = io({
      path: '/socket.io',
      withCredentials: true,
      auth: sessionToken ? { sessionToken } : {},
      transports: ['websocket', 'polling'],
      // Behind a proxy that can't upgrade connections (the Vercel front), fall back to long polling.
      tryAllTransports: true,
    });
    const invalidate = (...keys: string[]) =>
      keys.forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));

    socket.on('connect', () => {
      setConnected(true);
      // We may have missed events while offline: refresh everything that is on screen.
      void qc.invalidateQueries();
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('order:changed', () =>
      invalidate('orders', 'session', 'kitchen', 'floor', 'preorders'),
    );
    socket.on('session:changed', () => invalidate('session', 'floor', 'orders'));
    socket.on('call:changed', () => invalidate('session', 'floor', 'calls'));
    socket.on('floor:changed', () => invalidate('floor'));
    socket.on('menu:changed', () => invalidate('menu'));
    socket.on('preorder:changed', () => invalidate('preorders', 'kitchen'));
    socket.on('alert', (a) => onAlertRef.current?.(a));
    socket.on('staff:replaced', signedOutElsewhere);

    return () => {
      socket.disconnect();
    };
  }, [enabled, sessionToken, qc, onAlertRef]);

  return { connected };
}
