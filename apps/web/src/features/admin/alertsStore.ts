import type { AlertPayload } from '@qr-menu/shared';
import { create } from 'zustand';

/** Recent realtime alerts, shown in the admin dashboard's live feed. */
export const useAlertFeed = create<{
  items: (AlertPayload & { id: string })[];
  push: (a: AlertPayload) => void;
}>((set) => ({
  items: [],
  push: (a) =>
    set((s) => ({ items: [{ ...a, id: crypto.randomUUID() }, ...s.items].slice(0, 30) })),
}));
