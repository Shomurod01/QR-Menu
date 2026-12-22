import type {
  FloorStatsDto,
  CategoryDto,
  DailySummaryDto,
  ItemRankingDto,
  OrderDto,
  Paginated,
  Period,
  PreOrderDto,
  RevenueTrendDto,
  SettingsDto,
  StaffDto,
  ZoneDto,
} from '@qr-menu/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, qs } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';

/** Today's order count and service timings for the floor page (no money). */
export const useFloorStats = () =>
  useQuery({
    queryKey: ['floor-stats'],
    queryFn: () => api.get<FloorStatsDto>('/admin/floor-stats'),
    refetchInterval: 30_000,
  });

export const useDailySummary = (date?: string) =>
  useQuery({
    queryKey: ['analytics', 'daily', date],
    queryFn: () => api.get<DailySummaryDto>(`/admin/analytics/daily${qs({ from: date })}`),
    refetchInterval: 60_000,
  });

export const useItemRanking = (period: Period, date?: string) =>
  useQuery({
    queryKey: ['analytics', 'items', period, date],
    queryFn: () => api.get<ItemRankingDto>(`/admin/analytics/items${qs({ period, date })}`),
  });

export const useTrend = (days = 14) =>
  useQuery({
    queryKey: ['analytics', 'trend', days],
    queryFn: () => api.get<RevenueTrendDto>(`/admin/analytics/trend${qs({ days })}`),
  });

export const useAdminMenu = () =>
  useQuery({ queryKey: ['menu', 'admin'], queryFn: () => api.get<CategoryDto[]>('/admin/menu') });

export const useZones = () =>
  useQuery({ queryKey: ['zones'], queryFn: () => api.get<ZoneDto[]>('/admin/zones') });

export const useStaff = () =>
  useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffDto[]>('/admin/staff') });

export const useSettings = () =>
  useQuery({ queryKey: ['settings'], queryFn: () => api.get<SettingsDto>('/admin/settings') });

export const usePreorders = (date?: string) =>
  useQuery({
    queryKey: ['preorders', 'admin', date],
    queryFn: () => api.get<PreOrderDto[]>(`/admin/preorders${qs({ date })}`),
    refetchInterval: 60_000,
  });

export const useOrderHistory = (params: {
  status?: string;
  date?: string;
  tableId?: string;
  page: number;
}) =>
  useQuery({
    queryKey: ['orders', 'history', params],
    queryFn: () => api.get<Paginated<OrderDto>>(`/admin/orders${qs({ ...params, pageSize: 20 })}`),
    placeholderData: (prev) => prev,
  });

/** Generic admin mutation: invalidates the given caches and reports errors as toasts. */
export function useAdminMutation<TVars, TResult = unknown>(
  fn: (vars: TVars) => Promise<TResult>,
  invalidate: string[],
  successMessage?: string,
) {
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      if (successMessage) toast.success(successMessage);
      await Promise.all(invalidate.map((k) => qc.invalidateQueries({ queryKey: [k] })));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}
