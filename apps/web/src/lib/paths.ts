/** Page addresses, in Uzbek. (API addresses under /api are separate and stay as they are.) */
export const PATHS = {
  home: '/',
  preorder: '/oldindan-buyurtma',
  menu: '/menyu',
  myOrders: '/buyurtmalarim',
  waiter: '/ofitsiant',
  waiterOrders: '/ofitsiant/buyurtmalar',
  waiterTables: '/ofitsiant/stollar',
  kitchen: '/oshxona',
  admin: '/admin',
  adminOrders: '/admin/buyurtmalar',
  adminPreorders: '/admin/oldindan-buyurtmalar',
  adminReports: '/admin/hisobotlar',
  adminMenu: '/admin/menyu',
  adminTables: '/admin/stollar',
  adminTablesPrint: '/admin/stollar/chop-etish',
  adminStaff: '/admin/xodimlar',
  adminSettings: '/admin/sozlamalar',
} as const;

/** The earlier English addresses. They live on in bookmarks and home-screen icons. */
const OLD: [string, string][] = [
  ['/admin/tables/print', PATHS.adminTablesPrint],
  ['/admin/preorders', PATHS.adminPreorders],
  ['/admin/orders', PATHS.adminOrders],
  ['/admin/reports', PATHS.adminReports],
  ['/admin/menu', PATHS.adminMenu],
  ['/admin/tables', PATHS.adminTables],
  ['/admin/staff', PATHS.adminStaff],
  ['/admin/settings', PATHS.adminSettings],
  ['/waiter/tables', PATHS.waiterTables],
  ['/waiter/orders', PATHS.waiterOrders],
  ['/waiter', PATHS.waiter],
  ['/kitchen', PATHS.kitchen],
  ['/preorder', PATHS.preorder],
  ['/menu', PATHS.menu],
  ['/orders', PATHS.myOrders],
  ['/home', PATHS.home],
];

/** The Uzbek address for an earlier English one, keeping whatever follows it (a code, an id). */
export function uzbekPath(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, '');
  for (const [from, to] of OLD) {
    if (path === from) return to;
    if (path.startsWith(`${from}/`)) return to + path.slice(from.length);
  }
  return null;
}
