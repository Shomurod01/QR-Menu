import type { CategoryDto, MenuItemDto } from '@qr-menu/shared';
import { describe, expect, it } from 'vitest';
import { recommend } from './recommend';

const category = (id: string, dishes: [name: string, price: number, extra?: object][]) =>
  ({
    id,
    icon: id,
    items: dishes.map(
      ([name, price, extra]) =>
        ({
          id: name,
          price,
          available: true,
          tags: [],
          emoji: null,
          ...extra,
        }) as unknown as MenuItemDto,
    ),
  }) as unknown as CategoryDto;

const menu = [
  category('salads', [
    ['tomato', 12],
    ['greek', 35],
  ]),
  category('soups', [['mastava', 32]]),
  category('mains', [
    ['osh', 45],
    ['manti', 36],
  ]),
  category('drinks', [
    ['tea', 8],
    ['cola', 10],
  ]),
  category('desserts', [
    ['cake', 26, { tags: ['bestseller'] }],
    ['ice', 20],
  ]),
];
const names = (cart: string[], from = menu) => recommend(from, new Set(cart)).map((s) => s.item.id);

describe('recommend', () => {
  it('suggests a drink, a salad and a dessert with a main course', () => {
    expect(names(['osh'])).toEqual(['tea', 'cake', 'tomato', 'cola']);
  });

  it('skips categories the guest already chose from', () => {
    expect(names(['osh', 'tea', 'tomato'])).toEqual(['cake', 'mastava', 'ice']);
  });

  it('never suggests sold-out dishes', () => {
    const soldOut = [
      category('mains', [['osh', 45]]),
      category('drinks', [['tea', 8, { available: false }]]),
    ];
    expect(names(['osh'], soldOut)).toEqual([]);
  });

  it('suggests nothing when the order covers the whole menu', () => {
    expect(names(['osh', 'tea', 'tomato', 'mastava', 'cake'])).toEqual([]);
  });
});
