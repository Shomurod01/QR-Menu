import type { MeDto, Role } from '@qr-menu/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '@/lib/api';

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.get<MeDto>('/auth/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
}

export function homeFor(role: Role): string {
  return role === 'ADMIN' ? '/admin' : role === 'KITCHEN' ? '/kitchen' : '/waiter';
}

export function useLogout() {
  const qc = useQueryClient();
  return async () => {
    await api.post('/auth/logout').catch(() => undefined);
    qc.clear();
    window.location.href = '/staff';
  };
}
