import type { Role } from '@qr-menu/shared';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { PageLoader } from '@/components/ui/misc';
import { STAFF_LOGIN, homeFor, useMe } from './auth';

/** Route guard: unauthenticated → the sign-in page, wrong role → that user's own home. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { data: me, isLoading } = useMe();
  const location = useLocation();
  if (isLoading) return <PageLoader />;
  if (!me) return <Navigate to={STAFF_LOGIN} replace state={{ from: location.pathname }} />;
  if (!roles.includes(me.role)) return <Navigate to={homeFor(me.role)} replace />;
  return <>{children}</>;
}
