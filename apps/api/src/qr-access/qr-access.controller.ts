import { Controller, Get, UseGuards } from '@nestjs/common';
import type { Room } from '@prisma/client';
import { Public } from '../auth/decorators';
import { CurrentRoom } from './current-room.decorator';
import { QrTokenGuard } from './qr-token.guard';

/** Routes of QrAccessModule (components.md, section 2). */
// Guests have no login; QrTokenGuard checks the room token (components.md 2.2).
@Public()
@UseGuards(QrTokenGuard)
@Controller('g/:qrToken')
export class QrAccessController {
  /**
   * GET /g/:qrToken/resolve (US-QR-01 1.1): the first call of the guest interface,
   * to show the room number. The answer has the room number only, never the key or
   * anything else of the token (US-QR-04).
   */
  @Get('resolve')
  resolve(@CurrentRoom() room: Room): { room: string } {
    // Text, as in the schema ("12A" is a valid room number; decided by Güney).
    return { room: room.roomNumber };
  }
}
