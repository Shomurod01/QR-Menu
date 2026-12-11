/**
 * Bill splitting (section 6 of the plan, "Hisobni har bir kishiga to'g'ri taqsimlash").
 *
 * - every line is assigned to one guest, or shared equally between several guests;
 * - the service charge is distributed proportionally to each guest's subtotal;
 * - all arithmetic is done in whole currency units (so'm) and rounding remainders are
 *   distributed deterministically, so the per-guest totals always add up to the table total.
 */

export interface BillGuestInput {
  id: string;
  label: string;
}

export interface BillLineInput {
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
  /** Guests sharing this line. Empty = not assigned yet. */
  guestIds: string[];
}

export interface SplitBillInput {
  guests: BillGuestInput[];
  lines: BillLineInput[];
  /** e.g. 10 for 10 %. */
  serviceChargePercent: number;
}

export interface GuestShareLine {
  lineId: string;
  name: string;
  quantity: number;
  /** Amount this guest pays for the line. */
  amount: number;
  /** Total number of guests sharing the line (1 = personal item). */
  sharedBetween: number;
}

export interface GuestBill {
  guestId: string;
  label: string;
  lines: GuestShareLine[];
  subtotal: number;
  serviceCharge: number;
  total: number;
}

export interface SplitBillResult {
  guests: GuestBill[];
  unassigned: { lines: BillLineInput[]; subtotal: number; serviceCharge: number; total: number };
  subtotal: number;
  serviceCharge: number;
  total: number;
}

/** Splits `amount` into `parts` integers that differ by at most 1 and sum to `amount`. */
export function splitEvenly(amount: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.floor(amount / parts);
  const remainder = amount - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}

/**
 * Distributes `total` proportionally to `weights` using the largest-remainder method.
 * The result always sums to exactly `total`.
 */
export function allocateProportionally(total: number, weights: number[]): number[] {
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / weightSum);
  const floored = raw.map(Math.floor);
  let leftover = total - floored.reduce((a, b) => a + b, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const { index } of order) {
    if (leftover <= 0) break;
    floored[index] = (floored[index] ?? 0) + 1;
    leftover -= 1;
  }
  return floored;
}

export function calcServiceCharge(subtotal: number, percent: number): number {
  return Math.round((subtotal * percent) / 100);
}

export function splitBill({
  guests,
  lines,
  serviceChargePercent,
}: SplitBillInput): SplitBillResult {
  const knownGuests = new Set(guests.map((g) => g.id));
  const perGuest = new Map<string, GuestShareLine[]>(guests.map((g) => [g.id, []]));
  const unassignedLines: BillLineInput[] = [];

  for (const line of lines) {
    const amount = line.unitPrice * line.quantity;
    const sharers = line.guestIds.filter((id) => knownGuests.has(id));
    if (sharers.length === 0) {
      unassignedLines.push(line);
      continue;
    }
    // Stable order so the extra so'm from rounding always lands on the same guest.
    const ordered = guests.map((g) => g.id).filter((id) => sharers.includes(id));
    const shares = splitEvenly(amount, ordered.length);
    ordered.forEach((guestId, i) => {
      perGuest.get(guestId)!.push({
        lineId: line.id,
        name: line.name,
        quantity: line.quantity,
        amount: shares[i] ?? 0,
        sharedBetween: ordered.length,
      });
    });
  }

  const guestSubtotals = guests.map((g) =>
    perGuest.get(g.id)!.reduce((sum, l) => sum + l.amount, 0),
  );
  const unassignedSubtotal = unassignedLines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const subtotal = guestSubtotals.reduce((a, b) => a + b, 0) + unassignedSubtotal;
  const serviceCharge = calcServiceCharge(subtotal, serviceChargePercent);
  const serviceShares = allocateProportionally(serviceCharge, [
    ...guestSubtotals,
    unassignedSubtotal,
  ]);

  const guestBills: GuestBill[] = guests.map((g, i) => {
    const sub = guestSubtotals[i] ?? 0;
    const svc = serviceShares[i] ?? 0;
    return {
      guestId: g.id,
      label: g.label,
      lines: perGuest.get(g.id)!,
      subtotal: sub,
      serviceCharge: svc,
      total: sub + svc,
    };
  });
  const unassignedService = serviceShares[guests.length] ?? 0;

  return {
    guests: guestBills,
    unassigned: {
      lines: unassignedLines,
      subtotal: unassignedSubtotal,
      serviceCharge: unassignedService,
      total: unassignedSubtotal + unassignedService,
    },
    subtotal,
    serviceCharge,
    total: subtotal + serviceCharge,
  };
}
