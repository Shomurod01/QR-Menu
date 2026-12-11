/** Formats an integer amount, e.g. 188000 → "188 000". */
export function formatAmount(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatMoney(amount: number, currency = "so'm"): string {
  return `${formatAmount(amount)} ${currency}`;
}
