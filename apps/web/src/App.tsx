/**
 * Skeleton of the web app (WBS 5.1). The four parts of components.md, section 1:
 *
 * - Guest interface, opened at /g/:qrToken, no login (Nehir, WBS 5.5)
 * - Staff screens, Manager dashboard, Admin screens, after login (Azra, WBS 5.6)
 *
 * The router, the API client, the styles and the translations are chosen and
 * added by the owners of 5.5 and 5.6. The API address comes from VITE_API_URL,
 * fixed at build time (deployment.puml).
 *
 * Router: React Router. Each part adds its own list of routes below; a part's
 * screens are loaded only when one of its routes is opened.
 */
import { createBrowserRouter, RouterProvider } from 'react-router';
import { guestRoutes } from './guest/routes';
import { staffRoutes } from './staff/routes';

function Placeholder() {
  return (
    <main>
      <h1>QRest</h1>
      <p>Skeleton. Guest interface: /g/:qrToken. Staff, manager and admin screens: after login.</p>
    </main>
  );
}

const router = createBrowserRouter([
  // Guest screens (WBS 5.5), opened from a room QR code without login.
  ...guestRoutes,
  // Staff, manager and admin screens (WBS 5.6): /staff and /admin.
  ...staffRoutes,
  { path: '*', element: <Placeholder /> },
]);

export function App() {
  return <RouterProvider router={router} />;
}
