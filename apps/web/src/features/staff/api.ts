import type {
  FloorTableDto,
  OrderDto,
  OrderStatus,
  PlaceOrderInput,
  SessionDetailDto,
  CloseSessionInput,
} from '@qr-menu/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';

export function useFloor(scope: 'waiter' | 'admin') {
  return useQuery({
    queryKey: ['floor', scope],
    queryFn: () => api.get<FloorTableDto[]>(scope === 'admin' ? '/admin/floor' : '/waiter/tables'),
    refetchInterval: 30_000,
  });
}

export function useActiveOrders() {
  return useQuery({
    queryKey: ['orders', 'active'],
    queryFn: () => api.get<OrderDto[]>('/waiter/orders'),
    refetchInterval: 30_000,
  });
}

export function useSessionDetail(sessionId: string | null | undefined) {
  return useQuery({
    queryKey: ['session', 'staff', sessionId],
    queryFn: () => api.get<SessionDetailDto>(`/sessions/${sessionId}`),
    enabled: !!sessionId,
  });
}

/** Wraps a mutation with cache invalidation and error toasts — staff actions all behave the same. */
function useStaffMutation<TVars, TResult>(
  fn: (vars: TVars) => Promise<TResult>,
  onSuccess?: (r: TResult) => void,
) {
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (r) => {
      onSuccess?.(r);
      await Promise.all(
        ['session', 'floor', 'orders', 'kitchen'].map((k) =>
          qc.invalidateQueries({ queryKey: [k] }),
        ),
      );
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

export const useOrderStatus = () =>
  useStaffMutation((v: { orderId: string; status: OrderStatus; reason?: string }) =>
    api.patch<OrderDto>(`/orders/${v.orderId}/status`, { status: v.status, reason: v.reason }),
  );

export const useOpenTable = () =>
  useStaffMutation((tableId: string) => api.post<SessionDetailDto>(`/tables/${tableId}/session`));

export const useStaffOrder = () =>
  useStaffMutation((v: { sessionId: string; input: PlaceOrderInput }) =>
    api.post<OrderDto>(`/sessions/${v.sessionId}/orders`, v.input),
  );

export const useUpdateItem = () =>
  useStaffMutation((v: { itemId: string; quantity: number }) =>
    api.patch<OrderDto>(`/order-items/${v.itemId}`, { quantity: v.quantity }),
  );

export const useCancelItem = () =>
  useStaffMutation((v: { itemId: string; reason: string }) =>
    api.post<OrderDto>(`/order-items/${v.itemId}/cancel`, { reason: v.reason }),
  );

export const useAddGuest = () =>
  useStaffMutation((sessionId: string) => api.post(`/sessions/${sessionId}/guests`, {}));

export const useRemoveGuest = () =>
  useStaffMutation((v: { sessionId: string; guestId: string }) =>
    api.del(`/sessions/${v.sessionId}/guests/${v.guestId}`),
  );

export const useAssignItem = () =>
  useStaffMutation((v: { itemId: string; guestIds: string[] }) =>
    api.put(`/order-items/${v.itemId}/guests`, { guestIds: v.guestIds }),
  );

export const useSummonWaiter = () =>
  useStaffMutation((tableId: string) => api.post(`/admin/tables/${tableId}/summon`));

export const useResolveCall = () =>
  useStaffMutation((callId: string) => api.post(`/calls/${callId}/resolve`));

export const useCloseSession = () =>
  useStaffMutation((v: { sessionId: string; input: CloseSessionInput }) =>
    api.post<SessionDetailDto>(`/sessions/${v.sessionId}/close`, v.input),
  );
