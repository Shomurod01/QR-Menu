import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, useLocation } from 'react-router';
import { PageLoader } from '@/components/ui/misc';
import { STAFF_LOGIN, STAFF_LOGIN_RU } from '@/features/auth/auth';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequireRole } from '@/features/auth/RequireRole';
import { GuestLayout } from '@/features/guest/GuestLayout';
import { GuestMenuPage } from '@/features/guest/GuestMenuPage';
import { GuestOrdersPage } from '@/features/guest/GuestOrdersPage';
import { LandingPage } from '@/features/guest/LandingPage';
import { PreorderPage, PreorderStatusPage } from '@/features/guest/PreorderPages';
import { TableEntryPage } from '@/features/guest/TableEntryPage';
import { NotFound } from './NotFound';
import { PATHS, uzbekPath } from '@/lib/paths';

// Staff areas are code-split so guests on mobile data only download the menu.
const WaiterLayout = lazy(() =>
  import('@/features/waiter/WaiterLayout').then((m) => ({ default: m.WaiterLayout })),
);
const WaiterTablesPage = lazy(() =>
  import('@/features/waiter/WaiterTablesPage').then((m) => ({ default: m.WaiterTablesPage })),
);
const WaiterOrdersPage = lazy(() =>
  import('@/features/waiter/WaiterOrdersPage').then((m) => ({ default: m.WaiterOrdersPage })),
);
const WaiterTablePage = lazy(() =>
  import('@/features/waiter/WaiterTablePage').then((m) => ({ default: m.WaiterTablePage })),
);
const KitchenPage = lazy(() =>
  import('@/features/kitchen/KitchenPage').then((m) => ({ default: m.KitchenPage })),
);
const AdminLayout = lazy(() =>
  import('@/features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const DashboardPage = lazy(() =>
  import('@/features/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ReportsPage = lazy(() =>
  import('@/features/admin/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
const MenuPage = lazy(() =>
  import('@/features/admin/MenuPage').then((m) => ({ default: m.MenuPage })),
);
const TablesPage = lazy(() =>
  import('@/features/admin/TablesPage').then((m) => ({ default: m.TablesPage })),
);
const PrintQrPage = lazy(() =>
  import('@/features/admin/TablesPage').then((m) => ({ default: m.PrintQrPage })),
);
const OrdersPage = lazy(() =>
  import('@/features/admin/OtherPages').then((m) => ({ default: m.OrdersPage })),
);
const PreordersPage = lazy(() =>
  import('@/features/admin/OtherPages').then((m) => ({ default: m.PreordersPage })),
);
const StaffPage = lazy(() =>
  import('@/features/admin/OtherPages').then((m) => ({ default: m.StaffPage })),
);
const SettingsPage = lazy(() =>
  import('@/features/admin/OtherPages').then((m) => ({ default: m.SettingsPage })),
);

const VaultGate = lazy(() =>
  import('@/features/admin/vault').then((m) => ({ default: m.VaultGate })),
);

const s = (node: ReactNode) => <Suspense fallback={<PageLoader />}>{node}</Suspense>;

/** An earlier English address goes on to its Uzbek one; anything else is not found. */
function OldAddress() {
  const { pathname, search } = useLocation();
  const to = uzbekPath(pathname);
  return to ? <Navigate to={to + search} replace /> : <NotFound />;
}

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/t/:code', element: <TableEntryPage /> },
  {
    element: <GuestLayout />,
    children: [
      { path: PATHS.menu, element: <GuestMenuPage /> },
      { path: PATHS.myOrders, element: <GuestOrdersPage /> },
    ],
  },
  { path: PATHS.preorder, element: <PreorderPage /> },
  { path: `${PATHS.preorder}/:code`, element: <PreorderStatusPage /> },
  // Staff sign-in lives on its own page; nothing on the guest side links to it.
  { path: STAFF_LOGIN, element: <LoginPage /> },
  ...STAFF_LOGIN_RU.map((path) => ({ path, element: <LoginPage locale="ru" /> })),
  {
    path: PATHS.waiter,
    element: <RequireRole roles={['WAITER', 'ADMIN']}>{s(<WaiterLayout />)}</RequireRole>,
    children: [
      { index: true, element: s(<WaiterTablesPage />) },
      { path: PATHS.waiterOrders, element: s(<WaiterOrdersPage />) },
      { path: `${PATHS.waiterTables}/:id`, element: s(<WaiterTablePage />) },
    ],
  },
  {
    path: PATHS.kitchen,
    element: <RequireRole roles={['KITCHEN', 'ADMIN']}>{s(<KitchenPage />)}</RequireRole>,
  },
  {
    path: PATHS.adminTablesPrint,
    element: (
      <RequireRole roles={['ADMIN']}>
        {s(
          <VaultGate>
            <PrintQrPage />
          </VaultGate>,
        )}
      </RequireRole>
    ),
  },
  {
    path: PATHS.admin,
    element: <RequireRole roles={['ADMIN']}>{s(<AdminLayout />)}</RequireRole>,
    children: [
      { index: true, element: s(<DashboardPage />) },
      { path: PATHS.adminOrders, element: s(<OrdersPage />) },
      { path: PATHS.adminPreorders, element: s(<PreordersPage />) },
      {
        path: PATHS.adminReports,
        element: s(
          <VaultGate>
            <ReportsPage />
          </VaultGate>,
        ),
      },
      { path: PATHS.adminMenu, element: s(<MenuPage />) },
      {
        path: PATHS.adminTables,
        element: s(
          <VaultGate>
            <TablesPage />
          </VaultGate>,
        ),
      },
      {
        path: PATHS.adminStaff,
        element: s(
          <VaultGate>
            <StaffPage />
          </VaultGate>,
        ),
      },
      {
        path: PATHS.adminSettings,
        element: s(
          <VaultGate>
            <SettingsPage />
          </VaultGate>,
        ),
      },
    ],
  },
  { path: '*', element: <OldAddress /> },
]);
