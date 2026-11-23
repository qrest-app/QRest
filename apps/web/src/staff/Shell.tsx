/**
 * Frame of every page after login: the header (mockups 05, 06) and, for the
 * admin, the side navigation (mockups 07, 08, 09, 11). Only the pages the role
 * may open are offered; the API still checks every call itself (403).
 */
import type { ReactNode } from 'react';
import { UserRole } from '@qrest/shared';
import { useAuth } from './auth';
import { useI18n } from './i18n';
import { useConnectionState } from './live';
import { useDepartments } from './queue/requests';
import { NavLink as RouterNavLink, useLocation } from 'react-router';
import { Button, LanguageSwitch } from './ui';

function LiveIndicator() {
  const { t } = useI18n();
  const state = useConnectionState();
  const styles = {
    connected: 'bg-green-50 text-green-800',
    connecting: 'bg-amber-50 text-amber-900',
    offline: 'bg-red-50 text-red-800',
  };
  return (
    <p role="status" className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold ${styles[state]}`}>
      <span aria-hidden="true" className="text-xs">●</span>
      {t(`live.${state}`)}
    </p>
  );
}

const managerLinks = [
  { href: '/admin', key: 'nav.dashboard' },
  { href: '/admin/queue', key: 'nav.liveQueue' },
];

const adminLinks = [
  { href: '/admin/rooms', key: 'nav.rooms' },
  { href: '/admin/staff', key: 'nav.staffAccounts' },
  { href: '/admin/categories', key: 'nav.categories' },
  { href: '/admin/qr-codes', key: 'nav.qrCodes' },
];

function NavLink({ href, label, block }: { href: string; label: string; block?: boolean }) {
  return (
    <RouterNavLink
      to={href}
      end
      className={({ isActive }) =>
        `${block ? 'flex' : 'inline-flex'} min-h-11 items-center rounded-lg px-4 font-semibold ${
          isActive ? 'bg-blue-100 text-blue-900' : 'text-gray-800 hover:bg-gray-100'
        }`
      }
    >
      {label}
    </RouterNavLink>
  );
}

export function Shell({ children, headerExtra }: { children: ReactNode; headerExtra?: ReactNode }) {
  const { user, logout } = useAuth();
  const { t, departmentName } = useI18n();
  const departments = useDepartments(!!user);
  const path = useLocation().pathname;
  if (!user) return null;

  const isAdmin = user.role === UserRole.ADMIN;
  const isManager = user.role === UserRole.MANAGER;
  const section = isAdmin ? t('nav.sectionAdmin') : isManager ? t('nav.sectionManager') : t('nav.sectionStaff');
  const who = user.role === UserRole.STAFF ? departmentName(user.departmentId, departments.data) : t(`roles.${user.role}`);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">
        {t('common.skipToContent')}
      </a>
      <header className="border-b border-gray-200 bg-white">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <p className="flex items-center gap-3">
            <span className="text-2xl font-extrabold text-blue-800">QRest</span>
            <span className="border-l border-gray-300 pl-3 text-lg text-gray-700">{section}</span>
          </p>
          {isManager && (
            <nav aria-label={t('nav.main')} className="flex gap-1">
              {managerLinks.map((link) => (
                <NavLink key={link.href} href={link.href} label={t(link.key)} />
              ))}
            </nav>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-3">
            {user.role !== UserRole.ADMIN || path === '/admin' || path === '/admin/queue' ? <LiveIndicator /> : null}
            {headerExtra}
            <LanguageSwitch />
            <p className="text-right leading-tight">
              {/* The claims carry no username; if the stored name is gone, show the role (review on #41). */}
              <span className="block font-semibold text-gray-900">{user.username || t(`roles.${user.role}`)}</span>
              <span className="block text-gray-700">{who}</span>
            </p>
            <Button onClick={() => void logout()}>{t('auth.logout')}</Button>
          </div>
        </div>
      </header>
      {isAdmin ? (
        <div className="lg:flex">
          <nav aria-label={t('nav.main')} className="border-b border-gray-200 bg-white p-4 lg:min-h-[calc(100vh-4.5rem)] lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
            <p className="mb-2 px-4 text-sm font-semibold tracking-wider text-gray-700 uppercase">{t('nav.groupAdministration')}</p>
            <div className="flex flex-wrap gap-1 lg:block lg:space-y-1">
              {adminLinks.map((link) => (
                <NavLink key={link.href} href={link.href} label={t(link.key)} block />
              ))}
            </div>
            <p className="mt-6 mb-2 px-4 text-sm font-semibold tracking-wider text-gray-700 uppercase">{t('nav.groupManagement')}</p>
            <div className="flex flex-wrap gap-1 lg:block lg:space-y-1">
              {managerLinks.map((link) => (
                <NavLink key={link.href} href={link.href} label={t(link.key)} block />
              ))}
            </div>
          </nav>
          <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 sm:p-8">
            {children}
          </main>
        </div>
      ) : (
        <main id="main" tabIndex={-1} className="p-4 sm:p-8">
          {children}
        </main>
      )}
    </div>
  );
}
