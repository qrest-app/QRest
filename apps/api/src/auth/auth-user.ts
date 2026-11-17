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
 * Claims of the access token.
 *
 * `sub`, `role` and `departmentId` are the claims of components.md section 4.
 * `department` (the department name) and the lower-case `role` value are what the
 * test US-AUTH-01 1.1 reads from the token; components.md does not fix the role's
 * spelling or forbid a further claim. The Web app may show both without a lookup.
 * Open question to Güney (PR description); if the answer changes them, only
 * toAccessClaims and fromAccessClaims change.
 */
export interface AccessClaims {
  sub: string;
  typ: typeof TokenType.ACCESS;
  role: Lowercase<UserRole>;
  departmentId: string | null;
  department: string | null;
}

export function toAccessClaims(user: {
  id: string;
  role: UserRole;
  departmentId: string | null;
  department: { name: string } | null;
}): AccessClaims {
  return {
    sub: user.id,
    typ: TokenType.ACCESS,
    role: user.role.toLowerCase() as Lowercase<UserRole>,
    departmentId: user.departmentId,
    department: user.department?.name ?? null,
  };
}

/** Returns null when the claims are not those of an access token of this API. */
export function fromAccessClaims(claims: Record<string, unknown>): AuthUser | null {
  if (claims.typ !== TokenType.ACCESS || typeof claims.sub !== 'string' || typeof claims.role !== 'string') {
    return null;
  }
  const role = claims.role.toUpperCase();
  if (!Object.values(UserRole).includes(role as UserRole)) return null;
  const departmentId = typeof claims.departmentId === 'string' ? claims.departmentId : null;
  return { sub: claims.sub, role: role as UserRole, departmentId };
}
