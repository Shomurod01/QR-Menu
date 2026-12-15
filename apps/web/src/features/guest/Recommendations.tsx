import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney } from '@/hooks/useRestaurant';
import { useT } from '@/i18n';
import { useMenu } from './api';
import { useCartTotals } from './Cart';
import { DishCard, useDishQuantities } from './MenuBrowser';
import { recommend, type Suggestion } from './recommend';
import type { CartStore } from './store';

/**
 * Steps between the menu and the cart: the first time the guest opens the cart, the
 * recommendations come first. They are offered once per order, so nobody has to skip them twice.
 */
export function useCartSteps(cart: CartStore) {
  const { data: categories } = useMenu();
  const lines = cart((s) => s.lines);
  const [step, setStep] = useState<'menu' | 'recommend' | 'cart'>('menu');
  const [offered, setOffered] = useState(false);
  // Chosen when the page opens and kept, so cards don't move while the guest adds them.
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  return {
    step,
    suggestions,
    /** The cart button was pressed. */
    open: () => {
      const found = offered
        ? []
        : recommend(categories ?? [], new Set(lines.map((l) => l.menuItemId)));
      setSuggestions(found);
      setOffered(true);
      setStep(found.length > 0 ? 'recommend' : 'cart');
    },
    showCart: () => setStep('cart'),
    close: () => setStep('menu'),
    /** The order was sent: the next one gets recommendations again. */
    finish: () => {
      setStep('menu');
      setOffered(false);
    },
  };
}

/** "Recommended for you": dishes that go with the chosen ones, in the same cards as the menu. */
export function RecommendationsSheet({
  cart,
  open,
  suggestions,
  onClose,
  onContinue,
}: {
  cart: CartStore;
  open: boolean;
  suggestions: Suggestion[];
  onClose: () => void;
  onContinue: () => void;
}) {
  const t = useT();
  const money = useMoney();
  const { subtotal } = useCartTotals(cart);
  const { quantityOf, addOne, removeOne } = useDishQuantities(cart);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('guest.recommend.title')}
      description={t('guest.recommend.text')}
      footer={
        <Button block size="xl" variant="brand" onClick={onContinue}>
          {t('guest.recommend.continue')} · <span className="tabular">{money(subtotal)}</span>
        </Button>
      }
    >
      <ul className="grid grid-cols-2 gap-3">
        {suggestions.map(({ item, emoji }) => (
          <li key={item.id}>
            <DishCard
              item={item}
              emoji={emoji}
              quantity={quantityOf(item.id)}
              onOpen={() => {
                if (quantityOf(item.id) === 0) addOne(item.id);
              }}
              onAdd={() => addOne(item.id)}
              onRemove={() => removeOne(item.id)}
            />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
