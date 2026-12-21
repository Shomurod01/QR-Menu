import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { useT } from '@/i18n';
import { ApiError } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { useQueryClient } from '@tanstack/react-query';
import { guestApi, useGuestSession } from './api';
import { CartBar, CartSheet } from './Cart';
import { MenuBrowser } from './MenuBrowser';
import { RecommendationsSheet, useCartSteps } from './Recommendations';
import { useGuestStore, useTableCart } from './store';
import { PATHS } from '@/lib/paths';

export function GuestMenuPage() {
  const t = useT();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const token = useGuestStore((s) => s.sessionToken)!;
  const { data: session } = useGuestSession();
  const lines = useTableCart((s) => s.lines);
  const clear = useTableCart((s) => s.clear);
  const steps = useCartSteps(useTableCart);
  const [orderNote, setOrderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    try {
      const order = await guestApi.placeOrder(token, {
        items: lines.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          note: l.note || undefined,
        })),
        note: orderNote.trim() || undefined,
      });
      clear();
      setOrderNote('');
      steps.finish();
      await qc.invalidateQueries({ queryKey: ['session'] });
      toast.success(t('guest.cart.sent', { n: order.number }));
      navigate(PATHS.myOrders);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'ITEM_UNAVAILABLE')
        await qc.invalidateQueries({ queryKey: ['menu'] });
      toast.error(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <MenuBrowser cart={useTableCart} stickyTop={64} />
      <CartBar
        cart={useTableCart}
        onOpen={steps.open}
        className="bottom-[calc(5.75rem+env(safe-area-inset-bottom))]"
      />
      <RecommendationsSheet
        cart={useTableCart}
        open={steps.step === 'recommend'}
        suggestions={steps.suggestions}
        onClose={steps.close}
        onContinue={steps.showCart}
      />
      <CartSheet
        cart={useTableCart}
        open={steps.step === 'cart'}
        onClose={steps.close}
        serviceChargePercent={session?.serviceChargePercent ?? 0}
        footer={({ hasUnavailable }) => (
          <div className="space-y-3">
            <Textarea
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value.slice(0, 200))}
              placeholder={t('guest.cart.orderNote')}
              className="min-h-0 py-2 text-sm"
              rows={1}
            />
            <Button
              block
              size="xl"
              variant="brand"
              loading={submitting}
              disabled={hasUnavailable}
              onClick={submit}
            >
              {t('guest.cart.placeOrder')}
            </Button>
            <p className="text-center text-xs text-muted">{t('guest.cart.sentTo')}</p>
          </div>
        )}
      />
    </>
  );
}
