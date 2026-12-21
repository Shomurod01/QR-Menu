import type { MeDto, Role } from '@qr-menu/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '@/lib/api';
import { PATHS } from '@/lib/paths';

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

/** Staff sign-in page. Russian speakers can also open /sotrudniki or /сотрудники. */
export const STAFF_LOGIN = '/xodimlar';
export const STAFF_LOGIN_RU = ['/sotrudniki', '/сотрудники'];

export function isLoginPath(path: string | undefined): boolean {
  if (!path) return false;
  const decoded = decodeURIComponent(path);
  return decoded === STAFF_LOGIN || STAFF_LOGIN_RU.includes(decoded);
}

export function homeFor(role: Role): string {
  return role === 'ADMIN' ? PATHS.admin : role === 'KITCHEN' ? PATHS.kitchen : PATHS.waiter;
}

export function useLogout() {
  const qc = useQueryClient();
  return async () => {
    await api.post('/auth/logout').catch(() => undefined);
    qc.clear();
    window.location.href = STAFF_LOGIN;
  };
}
