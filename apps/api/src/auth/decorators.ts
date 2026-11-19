import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserRole } from '@qrest/shared';
import type { AuthenticatedRequest, AuthUser } from './auth-user';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/**
 * The route needs no access token (components.md section 2.2). Both global guards
 * let it through. Guest routes still have QrTokenGuard.
 *
 * Opt-out on purpose: a route without this decorator is protected, so a forgotten
 * decorator gives 401, never an open endpoint.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Only these roles may call the route; RolesGuard answers 403 to any other role. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/**
 * The AuthUser that JwtAuthGuard put on the request, as a controller parameter:
 * `claim(@CurrentUser() user: AuthUser, ...)` (backend-services.puml).
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
