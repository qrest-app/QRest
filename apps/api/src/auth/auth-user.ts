import type { Request } from 'express';
import { UserRole } from '@qrest/shared';

/**
 * The caller of a protected route, read from the access token by JwtAuthGuard
 * (components.md section 4, "Caller types in method signatures").
 */
export interface AuthUser {
  /** User.id */
  sub: string;
  role: UserRole;
  /** null for MANAGER and ADMIN, who belong to no department. */
  departmentId: string | null;
}

/** An Express request after JwtAuthGuard has run. */
export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

/**
 * `typ` tells the two kinds of token apart. Both are signed with the same key, so
 * without it a refresh token (7 days) would also pass as an access token
 * (15 minutes) and the short lifetime of the access token would mean nothing.
 */
export const TokenType = { ACCESS: 'access', REFRESH: 'refresh' } as const;

/**
 * Claims of the access token: exactly those of components.md section 4 (`sub`,
 * `role`, `departmentId`), with `role` as the UserRole value of packages/shared
 * ("STAFF"), plus `typ` (see TokenType). Decided by Güney: no department name in
 * the token.
 */
export interface AccessClaims {
  sub: string;
  typ: typeof TokenType.ACCESS;
  role: UserRole;
  departmentId: string | null;
}

export function toAccessClaims(user: { id: string; role: UserRole; departmentId: string | null }): AccessClaims {
  return { sub: user.id, typ: TokenType.ACCESS, role: user.role, departmentId: user.departmentId };
}

/** Returns null when the claims are not those of an access token of this API. */
export function fromAccessClaims(claims: Record<string, unknown>): AuthUser | null {
  if (claims.typ !== TokenType.ACCESS || typeof claims.sub !== 'string') return null;
  // Object.values, not `in`: `'toString' in UserRole` is true (inherited).
  if (!(Object.values(UserRole) as unknown[]).includes(claims.role)) return null;
  const departmentId = typeof claims.departmentId === 'string' ? claims.departmentId : null;
  return { sub: claims.sub, role: claims.role as UserRole, departmentId };
}
