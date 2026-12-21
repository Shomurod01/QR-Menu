/**
 * What a number field shows for what was typed: digits only, with no zeros in front ("015000" →
 * "15000", "01" → "1"). An emptied field stays empty; a single "0" is allowed.
 */
export function cleanNumberText(typed: string, decimals = false): string {
  let s = typed.replace(',', '.').replace(decimals ? /[^\d.]/g : /\D/g, '');
  const dot = s.indexOf('.');
  if (dot >= 0) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '');
  if (s.startsWith('.')) s = `0${s}`;
  return s.replace(/^0+(?=\d)/, '');
}

/** The number behind the text; an empty field counts as 0 until something is typed. */
export const numberFromText = (text: string): number => Number(text) || 0;
