import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Room } from '@prisma/client';
import type { Request } from 'express';

/** An Express request on a guest route after QrTokenGuard has run. */
export interface GuestHttpRequest extends Request {
  room?: Room;
}

/**
 * The Room that QrTokenGuard read from `:qrToken`, as a controller parameter:
 * `create(@CurrentRoom() room: Room, ...)` (backend-services.puml).
 *
 * The room of a guest action comes only from here, never from the body or the
 * query (D-QR-2).
 */
export const CurrentRoom = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Room | undefined => ctx.switchToHttp().getRequest<GuestHttpRequest>().room,
);
