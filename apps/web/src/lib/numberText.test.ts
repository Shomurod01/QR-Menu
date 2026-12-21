import { describe, expect, it } from 'vitest';
import { cleanNumberText, numberFromText } from './numberText';

describe('number field text', () => {
  it('drops zeros in front of a number', () => {
    expect(cleanNumberText('01')).toBe('1');
    expect(cleanNumberText('015000')).toBe('15000');
    expect(cleanNumberText('000')).toBe('0');
  });
  it('lets the field be emptied', () => {
    expect(cleanNumberText('')).toBe('');
    expect(numberFromText('')).toBe(0);
  });
  it('keeps digits only, and one decimal point where decimals are allowed', () => {
    expect(cleanNumberText('15 000 so’m')).toBe('15000');
    expect(cleanNumberText('12,5', true)).toBe('12.5');
    expect(cleanNumberText('0.5', true)).toBe('0.5');
    expect(cleanNumberText('.5.2', true)).toBe('0.52');
  });
});
