/**
 * Frame of the staff, manager and admin screens (routes.tsx): the providers,
 * the log-in check and the role check. A screen the role may not open shows
 * "no permission"; the API still checks every call itself (403).
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, Navigate, Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router';
import { AuthProvider, landingPath, useAuth } from './auth';
import { ApiError } from './errors';
import { I18nProvider, useI18n } from './i18n';
import type { StaffRouteHandle } from './routes';
import { Shell } from './Shell';
import { Alert, Loading } from './ui';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 401, 403 or 404 does not get better by asking again.
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      refetchOnWindowFocus: true,
    },
  },
});

function NoPermission({ home }: { home: string }) {
  const { t } = useI18n();
  return (
    <Shell>
      <Alert tone="error" title={t('errors.http403')}>
        <Link to={home} className="font-semibold underline">
          {t('common.backToMyPage')}
        </Link>
      </Alert>
    </Shell>
  );
}

function Guard() {
  const { user, restoring } = useAuth();
  const { pathname } = useLocation();
  const matches = useMatches();
  const roles = matches.map((match) => (match.handle as StaffRouteHandle | undefined)?.roles).find(Boolean);

  if (restoring) return <Loading />;
  const onLogin = pathname === '/staff/login';
  if (!user) return onLogin ? <Outlet /> : <Navigate to="/staff/login" replace />;
  if (onLogin) return <Navigate to={landingPath(user.role)} replace />;
  if (roles && !roles.includes(user.role)) return <NoPermission home={landingPath(user.role)} />;
  return <Outlet />;
}

/** Each role lands on its own screen; also used for unknown addresses under /staff and /admin. */
export function ToLanding() {
  const { user } = useAuth();
  return <Navigate to={user ? landingPath(user.role) : '/staff/login'} replace />;
}

export function StaffLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <div className="qrest-staff min-h-screen bg-gray-100 text-gray-900">
            <Guard />
          </div>
          <ScrollRestoration />
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
