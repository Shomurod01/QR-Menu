import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';
import { useT } from '@/i18n';
import { api } from '@/lib/api';

/** Red bar while any staff account still uses a demo password from the manual. */
export function WeakPasswordsBanner() {
  const t = useT();
  // Under the 'staff' key, so saving a staff member re-checks it.
  const { data: logins } = useQuery({
    queryKey: ['staff', 'weak-passwords'],
    queryFn: () => api.get<string[]>('/admin/weak-passwords'),
    staleTime: 60_000,
  });
  if (!logins?.length) return null;
  return (
    <Link
      to="/admin/staff"
      className="flex items-start justify-center gap-2 bg-rose-600 px-4 py-2.5 text-sm font-bold text-white"
    >
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{t('admin.weakPasswords', { logins: logins.join(', ') })}</span>
    </Link>
  );
}
