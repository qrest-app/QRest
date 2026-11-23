/**
 * Log in, stay logged in, log out (log-in-and-out.puml).
 *
 * The access token is renewed one minute before it expires (D-AUTH-1), so a
 * staff member is not sent to the login page during a shift (US-AUTH-02). A
 * reload of the tab restores the session from the refresh token.
 */
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@qrest/shared';
import { api } from './api';
import { realtime } from './realtime';
import { session } from './session';
import type { SessionUser } from './types';

interface Auth {
  user: SessionUser | null;
  /** True until a stored session was restored or found missing. */
  restoring: boolean;
  login(username: string, password: string): Promise<SessionUser | null>;
  logout(): Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

/** Each role lands on its own screen. */
export function landingPath(role: UserRole): string {
  if (role === UserRole.STAFF) return '/staff';
  if (role === UserRole.MANAGER) return '/admin';
  return '/admin/rooms';
}

async function renew(): Promise<boolean> {
  const token = session.getRefreshToken();
  if (!token) return false;
  try {
    const answer = await api.refresh(token);
    session.renew(answer.accessToken);
    return true;
  } catch {
    session.clear();
    return false;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useSyncExternalStore(session.subscribe, session.getUser);
  const accessToken = useSyncExternalStore(session.subscribe, session.getAccessToken);
  const [restoring, setRestoring] = useState(() => !!session.getRefreshToken() && !session.getAccessToken());
  const queryClient = useQueryClient();

  // A reload keeps the refresh token only: get a new access token first.
  useEffect(() => {
    if (restoring) void renew().finally(() => setRestoring(false));
  }, [restoring]);

  // Renew one minute before the access token expires.
  useEffect(() => {
    if (!accessToken) return;
    const seconds = session.secondsLeft();
    if (seconds === null) return;
    const timer = setTimeout(() => void renew(), Math.max(5, seconds - 60) * 1000);
    return () => clearTimeout(timer);
  }, [accessToken]);

  // Live updates while logged in.
  const loggedIn = !!accessToken;
  useEffect(() => {
    if (!loggedIn) return;
    realtime.connect();
    return () => realtime.disconnect();
  }, [loggedIn]);

  // The session ended (log out, or a refresh that failed): forget every cached answer.
  useEffect(() => {
    if (!user && !restoring) queryClient.clear();
  }, [user, restoring, queryClient]);

  const login = useCallback(async (username: string, password: string) => {
    const pair = await api.login(username, password);
    return session.start(pair, username);
  }, []);

  const logout = useCallback(async () => {
    const token = session.getRefreshToken();
    try {
      if (token) await api.logout(token);
    } catch {
      // The log out always finishes on this device (D-AUTH-2: the server answers 200 anyway).
    }
    realtime.disconnect();
    // StaffLayout's guard then shows the login page.
    session.clear();
  }, []);

  return <AuthContext.Provider value={{ user, restoring, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth outside AuthProvider');
  return value;
}
