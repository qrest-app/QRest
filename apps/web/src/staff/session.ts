/**
 * The tokens of the logged-in user (US-AUTH-01 to 03, D-AUTH-1, D-AUTH-2).
 *
 * The access token (15 minutes) stays in memory only. The refresh token (7 days)
 * is kept in sessionStorage, so a reload of the tab keeps the shift going but
 * closing the tab ends it; log out also revokes it on the server.
 * The claims are read only to pick the screens of the role; the API checks
 * the signature, the role and the department itself (403).
 */
import { UserRole } from '@qrest/shared';
import type { SessionUser, TokenPair } from './types';

const REFRESH_KEY = 'qrest.staff.refreshToken';
const USER_KEY = 'qrest.staff.user';

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {
    // Storage blocked: the session then lasts until the tab reloads.
  }
}

function readStoredUser(): SessionUser | null {
  try {
    return JSON.parse(read(USER_KEY) ?? 'null') as SessionUser | null;
  } catch {
    return null;
  }
}

let accessToken: string | null = null;
let refreshToken: string | null = read(REFRESH_KEY);
/** Kept with the refresh token, so a reload shows the username before the first refresh. */
let user: SessionUser | null = refreshToken ? readStoredUser() : null;
const listeners = new Set<() => void>();

interface Claims {
  sub?: string;
  username?: string;
  role?: string;
  departmentId?: string | null;
  department?: string | null;
  exp?: number;
}

/** Payload of a JWT, without checking the signature (the API does that). */
export function decodeClaims(token: string): Claims {
  try {
    const part = token.split('.')[1] ?? '';
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      Array.from(atob(base64), (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''),
    );
    return JSON.parse(json) as Claims;
  } catch {
    return {};
  }
}

/** UserRole from the API or the claims; the tests write it in lower case ('staff'). */
export function toRole(value: unknown): UserRole | null {
  const upper = String(value ?? '').toUpperCase();
  return (Object.values(UserRole) as string[]).includes(upper) ? (upper as UserRole) : null;
}

function userFrom(token: string, given?: SessionUser): SessionUser | null {
  const claims = decodeClaims(token);
  const role = toRole(given?.role ?? claims.role);
  if (!role) return null;
  return {
    id: given?.id ?? claims.sub ?? '',
    username: given?.username ?? claims.username ?? claims.sub ?? '',
    role,
    departmentId: given?.departmentId ?? claims.departmentId ?? claims.department ?? null,
  };
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

export const session = {
  getAccessToken: (): string | null => accessToken,
  getRefreshToken: (): string | null => refreshToken,
  getUser: (): SessionUser | null => user,

  /** Seconds until the access token expires, or null when it has no `exp`. */
  secondsLeft(): number | null {
    if (!accessToken) return null;
    const exp = decodeClaims(accessToken).exp;
    return typeof exp === 'number' ? exp - Date.now() / 1000 : null;
  },

  /** After POST /auth/login. */
  start(pair: TokenPair): SessionUser | null {
    accessToken = pair.accessToken;
    refreshToken = pair.refreshToken;
    user = userFrom(pair.accessToken, pair.user);
    write(REFRESH_KEY, pair.refreshToken);
    write(USER_KEY, user ? JSON.stringify(user) : null);
    notify();
    return user;
  },

  /** After POST /auth/refresh. The refresh token is not rotated (components.md 5.3). */
  renew(newAccessToken: string): void {
    accessToken = newAccessToken;
    const renewed = userFrom(newAccessToken);
    // Keep the username from the login answer when the claims do not carry one.
    user = renewed ? { ...renewed, username: user?.username || renewed.username } : user;
    write(USER_KEY, user ? JSON.stringify(user) : null);
    notify();
  },

  clear(): void {
    accessToken = null;
    refreshToken = null;
    user = null;
    write(REFRESH_KEY, null);
    write(USER_KEY, null);
    notify();
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
