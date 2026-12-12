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
import { useGuestStore, useTableCart } from './store';

export function GuestMenuPage() {
  const t = useT();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const token = useGuestStore((s) => s.sessionToken)!;
  const { data: session } = useGuestSession();
  const lines = useTableCart((s) => s.lines);
  const clear = useTableCart((s) => s.clear);
  const [cartOpen, setCartOpen] = useState(false);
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
      setCartOpen(false);
      await qc.invalidateQueries({ queryKey: ['session'] });
      toast.success(t('guest.cart.sent', { n: order.number }));
      navigate('/orders');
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
      <section className="px-4 pt-4">
        <div className="relative overflow-hidden rounded-[1.8rem] bg-mesh p-5 text-white shadow-float">
          <img
            src="/art/1f35b.webp"
            alt=""
            className="pointer-events-none absolute -right-6 -bottom-8 size-40 rotate-[-12deg] opacity-95 drop-shadow-[0_18px_24px_rgb(0_0_0/0.45)]"
          />
          <p className="text-sm font-semibold text-white/70">{t('guest.hero.welcome')}</p>
          <h1 className="mt-1 max-w-[70%] font-display text-[28px] leading-[1.05] font-extrabold tracking-tight">
            {t('guest.hero.title')}
          </h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur">
              {t('guest.header.table', { n: session?.table.number ?? '' })}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur">
              {t('guest.hero.fast')}
            </span>
          </div>
        </div>
      </section>
      <MenuBrowser cart={useTableCart} stickyTop={64} />
      <CartBar
        cart={useTableCart}
        onOpen={() => setCartOpen(true)}
        className="bottom-[calc(5.75rem+env(safe-area-inset-bottom))]"
      />
      <CartSheet
        cart={useTableCart}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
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
