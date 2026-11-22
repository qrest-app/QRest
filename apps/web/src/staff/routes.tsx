/**
 * Routes of the staff, manager and admin screens (WBS 5.6), for the app's
 * router in App.tsx. Every screen is loaded only when it is opened, so the
 * guest interface does not carry this part.
 *
 *   /staff/login      log in (mockup 10)                         anyone
 *   /staff            request queue of the department (05)       STAFF
 *   /admin            dashboard (06)                             MANAGER, ADMIN
 *   /admin/queue      live queue of every department             MANAGER, ADMIN
 *   /admin/rooms      rooms (07)                                 ADMIN
 *   /admin/staff      staff accounts (11)                        ADMIN
 *   /admin/categories categories (08)                            ADMIN
 *   /admin/qr-codes   QR codes (09)                              ADMIN
 *
 * The screens offer only what the role may do; the API checks every call itself.
 */
import { UserRole } from '@qrest/shared';
import type { RouteObject } from 'react-router';

/** Roles that may open a route; read by StaffLayout. */
export interface StaffRouteHandle {
  roles: UserRole[];
}

const MANAGEMENT = [UserRole.MANAGER, UserRole.ADMIN];
const ADMIN = [UserRole.ADMIN];

const screen = (path: string, roles: UserRole[] | null, load: () => Promise<{ Component: () => JSX.Element }>): RouteObject => ({
  path,
  handle: roles ? ({ roles } satisfies StaffRouteHandle) : undefined,
  lazy: load,
});

export const staffRoutes: RouteObject[] = [
  {
    // Providers, log-in check and role check for every route below.
    lazy: async () => ({ Component: (await import('./StaffApp')).StaffLayout }),
    children: [
      screen('/staff/login', null, async () => ({ Component: (await import('./login/LoginPage')).LoginPage })),
      screen('/staff', [UserRole.STAFF], async () => ({ Component: (await import('./queue/QueuePage')).QueuePage })),
      screen('/admin', MANAGEMENT, async () => ({ Component: (await import('./dashboard/DashboardPage')).DashboardPage })),
      screen('/admin/queue', MANAGEMENT, async () => ({ Component: (await import('./queue/ManagerQueuePage')).ManagerQueuePage })),
      screen('/admin/rooms', ADMIN, async () => ({ Component: (await import('./admin/RoomsPage')).RoomsPage })),
      screen('/admin/staff', ADMIN, async () => ({ Component: (await import('./admin/StaffAccountsPage')).StaffAccountsPage })),
      screen('/admin/categories', ADMIN, async () => ({ Component: (await import('./admin/CategoriesPage')).CategoriesPage })),
      screen('/admin/qr-codes', ADMIN, async () => ({ Component: (await import('./admin/QrCodesPage')).QrCodesPage })),
      // Any other address under /staff or /admin goes to the user's own screen.
      screen('/staff/*', null, async () => ({ Component: (await import('./StaffApp')).ToLanding })),
      screen('/admin/*', null, async () => ({ Component: (await import('./StaffApp')).ToLanding })),
    ],
  },
];
