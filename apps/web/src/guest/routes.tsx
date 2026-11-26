import { useNavigate, useParams, type RouteObject } from 'react-router';
import { GuestApp } from './GuestApp';
import type { GuestRoute } from './types';

function GuestPage() {
  const { qrToken = '', '*': rest = '' } = useParams();
  const navigate = useNavigate();
  const [part, id, action] = rest.split('/');
  const route: GuestRoute =
    part === 'new' ? { screen: 'new-request' }
      : part === 'requests' && id && action === 'rate' ? { screen: 'rate', requestId: id }
        : part === 'requests' && id ? { screen: 'status', requestId: id }
          : { screen: 'home' };

  const toPath = (nextRoute: GuestRoute) =>
    nextRoute.screen === 'new-request' ? 'new'
      : nextRoute.screen === 'status' ? `requests/${encodeURIComponent(nextRoute.requestId)}`
        : nextRoute.screen === 'rate' ? `requests/${encodeURIComponent(nextRoute.requestId)}/rate`
          : '';

  return (
    <GuestApp
      qrToken={qrToken}
      route={route}
      onNavigate={(nextRoute) => {
        const suffix = toPath(nextRoute);
        // The promise navigate() may return is not used (SonarQube S9383).
        void navigate(`/g/${encodeURIComponent(qrToken)}${suffix ? `/${suffix}` : ''}`);
      }}
    />
  );
}

export const guestRoutes: RouteObject[] = [
  { path: '/g/:qrToken/*', Component: GuestPage },
];
