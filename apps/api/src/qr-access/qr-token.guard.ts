import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ApiErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../prisma/prisma.service';
import type { GuestHttpRequest } from './current-room.decorator';
import { QrTokenService } from './qr-token.service';

/**
 * Guard of every `/g/:qrToken/...` route (components.md 2.2): turns `:qrToken`
 * into a Room and puts it on the request for @CurrentRoom(). HTTP 401 when the
 * token is malformed or wrongly signed (US-QR-01 1.2, 1.3) or the room was removed
 * or never existed (US-QR-01 1.4, US-ADMIN-01 1.3).
 *
 * Runs after the global guards: the guest routes are @Public(), so JwtAuthGuard
 * lets them through and this guard is their only check.
 */
@Injectable()
export class QrTokenGuard implements CanActivate {
  constructor(
    private readonly tokens: QrTokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<GuestHttpRequest>();
    const qrToken = request.params.qrToken;
    const roomNumber = typeof qrToken === 'string' ? this.tokens.verify(qrToken) : null;
    // The signature is checked first, so a forged token costs no database query.
    const room = roomNumber ? await this.prisma.room.findUnique({ where: { roomNumber } }) : null;
    if (!room?.isActive) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, ApiErrorCode.QR_TOKEN_INVALID, 'This QR code is not valid');
    }
    request.room = room;
    return true;
  }
}
