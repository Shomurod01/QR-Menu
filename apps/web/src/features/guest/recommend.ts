import type { CategoryDto, MenuItemDto } from '@qr-menu/shared';

export interface Suggestion {
  item: MenuItemDto;
  emoji: string;
}

/** Only the most side-like categories are suggested, so nobody is offered a second main course. */
const MAX_CATEGORIES = 3;

/**
 * Dishes that complete the order: taken from categories the guest has nothing from yet, the
 * cheapest categories first (drinks, desserts and salads rather than another main course).
 * Works with any menu, because it relies on prices and not on category names. Within a category
 * hits come first, then cheaper dishes.
 */
export function recommend(
  categories: CategoryDto[],
  inCart: ReadonlySet<string>,
  limit = 4,
): Suggestion[] {
  const groups = categories
    .filter((c) => !c.items.some((i) => inCart.has(i.id)))
    .map((c) => ({ icon: c.icon, items: c.items.filter((i) => i.available) }))
    .filter((c) => c.items.length > 0)
    .map((c) => ({
      average: c.items.reduce((sum, i) => sum + i.price, 0) / c.items.length,
      dishes: [...c.items]
        .sort((a, b) => Number(isHit(b)) - Number(isHit(a)) || a.price - b.price)
        .map((item) => ({ item, emoji: item.emoji ?? c.icon })),
    }))
    .sort((a, b) => a.average - b.average)
    .slice(0, MAX_CATEGORIES);

  // One dish from each category in turn, so the page offers variety.
  const result: Suggestion[] = [];
  for (let round = 0; result.length < limit; round++) {
    const next = groups.flatMap((g) => g.dishes[round] ?? []);
    if (next.length === 0) break;
    result.push(...next);
  }
  return result.slice(0, limit);
}

const isHit = (item: MenuItemDto) => item.tags.includes('bestseller');
