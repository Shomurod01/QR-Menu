import { describe, expect, it } from 'vitest';
import { PATHS, uzbekPath } from './paths';

describe('earlier English addresses', () => {
  it('lead to the Uzbek ones', () => {
    expect(uzbekPath('/waiter')).toBe('/ofitsiant');
    expect(uzbekPath('/kitchen/')).toBe('/oshxona');
    expect(uzbekPath('/admin/tables')).toBe('/admin/stollar');
    expect(uzbekPath('/admin/tables/print')).toBe('/admin/stollar/chop-etish');
  });
  it('keep the code or id that follows', () => {
    expect(uzbekPath('/preorder/AV6DHC')).toBe('/oldindan-buyurtma/AV6DHC');
    expect(uzbekPath('/waiter/tables/abc')).toBe('/ofitsiant/stollar/abc');
  });
  it('leave every other address alone', () => {
    expect(uzbekPath('/menus')).toBeNull();
    for (const path of Object.values(PATHS)) expect(uzbekPath(path)).toBeNull();
  });
});
