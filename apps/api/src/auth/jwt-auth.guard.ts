import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ApiErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { AuthenticatedRequest, fromAccessClaims } from './auth-user';
import { IS_PUBLIC_KEY } from './decorators';

const unauthenticated = () =>
  new ApiException(HttpStatus.UNAUTHORIZED, ApiErrorCode.UNAUTHENTICATED, 'A valid access token is required');

/**
 * Global guard (APP_GUARD in AppModule): every route without @Public() needs a
 * valid access token in `Authorization: Bearer <token>`, else HTTP 401
 * (US-AUTH-02 2.2, US-AUTH-04 4.1 and 4.3). On success it puts the AuthUser on
 * the request for RolesGuard and the controllers.
 *
 * One answer for every failure (missing, malformed, expired, bad signature, a
 * refresh token used as an access token): the caller only needs to log in again.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // RealtimeGateway checks its token itself at the handshake (components.md 2.2).
    if (context.getType() !== 'http') return true;
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()])) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const match = /^Bearer (\S+)$/.exec(request.headers.authorization ?? '');
    if (!match) throw unauthenticated();

    let claims: Record<string, unknown>;
    try {
      // The algorithm is fixed in AuthModule (HS256), so a token that names another
      // algorithm, or "none", is rejected before its claims are read.
      claims = await this.jwt.verifyAsync<Record<string, unknown>>(match[1]);
    } catch {
      throw unauthenticated();
    }
    const user = fromAccessClaims(claims);
    if (!user) throw unauthenticated();

    request.user = user;
    return true;
  }
}
