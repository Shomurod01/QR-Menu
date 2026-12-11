import { formatMoney, type RestaurantInfoDto } from '@qr-menu/shared';
import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '@/lib/api';

export function useRestaurant() {
  return useQuery({
    queryKey: ['restaurant'],
    queryFn: () => api.get<RestaurantInfoDto>('/public/restaurant'),
    staleTime: 5 * 60_000,
  });
}

/** Formats amounts in the restaurant's currency, e.g. "188 000 so'm". */
export function useMoney() {
  const { data } = useRestaurant();
  const currency = data?.currency ?? "so'm";
  return useCallback((amount: number) => formatMoney(amount, currency), [currency]);
}
