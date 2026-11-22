import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiErrorCode, UserRole } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import type { AuthenticatedRequest } from './auth-user';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';

/**
 * Global guard, registered after JwtAuthGuard: when a route has @Roles(...), a
 * caller with another role gets HTTP 403 (US-AUTH-04 4.2, US-ADMIN-05,
 * US-DASH-07).
 *
 * It checks the role only. Department and owner need the Request row, so the
 * services check them (components.md 2.2).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, targets);
    if (!roles) return true;

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user && roles.includes(user.role)) return true;
    throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.FORBIDDEN_ROLE, 'Your role may not use this route');
  }
}
