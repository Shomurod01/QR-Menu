import type {
  CategoryDto,
  JoinTableResponse,
  MenuItemDto,
  OrderDto,
  PlaceOrderInput,
  SessionDto,
} from '@qr-menu/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ApiError, api } from '@/lib/api';
import { useGuestStore } from './store';

export function useMenu() {
  const query = useQuery({
    queryKey: ['menu', 'public'],
    queryFn: () => api.get<CategoryDto[]>('/public/menu'),
    staleTime: 60_000,
  });
  const itemsById = useMemo(() => {
    const map = new Map<string, MenuItemDto & { emoji: string }>();
    for (const c of query.data ?? [])
      for (const i of c.items) map.set(i.id, { ...i, emoji: i.emoji ?? c.icon });
    return map;
  }, [query.data]);
  return { ...query, itemsById };
}

export function useGuestSession() {
  const token = useGuestStore((s) => s.sessionToken);
  const clearSession = useGuestStore((s) => s.clearSession);
  return useQuery({
    queryKey: ['session', 'guest', token],
    enabled: !!token,
    queryFn: async () => {
      try {
        return await api.get<SessionDto>('/public/session', { sessionToken: token });
      } catch (e) {
        if (e instanceof ApiError && (e.code === 'SESSION_CLOSED' || e.status === 401))
          clearSession();
        throw e;
      }
    },
    refetchInterval: 60_000,
    retry: (count, e) => !(e instanceof ApiError && e.status < 500) && count < 2,
  });
}

export const guestApi = {
  join: (code: string, deviceId: string) =>
    api.post<JoinTableResponse>(`/public/tables/${code}/join`, { deviceId }),
  placeOrder: (token: string, input: Omit<PlaceOrderInput, 'guestId'>) =>
    api.post<OrderDto>('/public/session/orders', input, { sessionToken: token }),
  call: (token: string, type: 'WAITER' | 'BILL') =>
    api.post<{ id: string }>('/public/session/calls', { type }, { sessionToken: token }),
  linkPreorder: (token: string, code: string) =>
    api.post<SessionDto>('/public/session/preorder', { code }, { sessionToken: token }),
};
