import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartLine {
  /** menuItemId + note: the same dish with different notes stays on separate lines. */
  key: string;
  menuItemId: string;
  quantity: number;
  note: string;
}

const lineKey = (menuItemId: string, note: string) => `${menuItemId}::${note.trim().toLowerCase()}`;

interface CartSlice {
  lines: CartLine[];
  add: (menuItemId: string, quantity: number, note?: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  setNote: (key: string, note: string) => void;
  clear: () => void;
}

function cartSlice(set: (fn: (s: CartSlice) => Partial<CartSlice>) => void): CartSlice {
  return {
    lines: [],
    add: (menuItemId, quantity, note = '') =>
      set((s) => {
        const key = lineKey(menuItemId, note);
        const existing = s.lines.find((l) => l.key === key);
        return {
          lines: existing
            ? s.lines.map((l) =>
                l.key === key ? { ...l, quantity: Math.min(50, l.quantity + quantity) } : l,
              )
            : [...s.lines, { key, menuItemId, quantity, note: note.trim() }],
        };
      }),
    setQuantity: (key, quantity) =>
      set((s) => ({
        lines:
          quantity <= 0
            ? s.lines.filter((l) => l.key !== key)
            : s.lines.map((l) => (l.key === key ? { ...l, quantity } : l)),
      })),
    setNote: (key, note) =>
      set((s) => {
        const line = s.lines.find((l) => l.key === key);
        if (!line) return {};
        const newKey = lineKey(line.menuItemId, note);
        const others = s.lines.filter((l) => l.key !== key);
        const clash = others.find((l) => l.key === newKey);
        return {
          lines: clash
            ? others.map((l) =>
                l.key === newKey ? { ...l, quantity: l.quantity + line.quantity } : l,
              )
            : s.lines.map((l) => (l.key === key ? { ...l, key: newKey, note: note.trim() } : l)),
        };
      }),
    clear: () => set(() => ({ lines: [] })),
  };
}

/** Cart for ordering at the table. Persisted so a page reload never loses the selection. */
export const useTableCart = create<CartSlice>()(
  persist((set) => cartSlice(set), { name: 'qr-cart-table' }),
);

/** Separate cart for pre-orders from home, so the two flows never mix. */
export const usePreorderCart = create<CartSlice>()(
  persist((set) => cartSlice(set), { name: 'qr-cart-preorder' }),
);

export type CartStore = typeof useTableCart;

interface GuestState {
  deviceId: string;
  tableCode: string | null;
  sessionToken: string | null;
  /** Pre-order codes created on this phone (to show status and link them at the table). */
  preorderCodes: string[];
  setTable: (code: string, token: string) => void;
  clearSession: () => void;
  rememberPreorder: (code: string) => void;
}

export const useGuestStore = create<GuestState>()(
  persist(
    (set) => ({
      deviceId: crypto.randomUUID(),
      tableCode: null,
      sessionToken: null,
      preorderCodes: [],
      setTable: (tableCode, sessionToken) => set({ tableCode, sessionToken }),
      clearSession: () => set({ sessionToken: null }),
      rememberPreorder: (code) =>
        set((s) => ({
          preorderCodes: [code, ...s.preorderCodes.filter((c) => c !== code)].slice(0, 5),
        })),
    }),
    { name: 'qr-guest' },
  ),
);
