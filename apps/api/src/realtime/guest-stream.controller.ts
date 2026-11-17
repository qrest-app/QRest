import { Controller, Get, UseGuards } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';
import { Public } from '../auth/decorators';
import { QrTokenGuard } from '../qr-access/qr-token.guard';

/**
 * Routes of RealtimeModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.4 builds it; the parameters are added together with the rule.
 */
// Guests have no login; QrTokenGuard checks the room token (components.md 2.2).
@Public()
@UseGuards(QrTokenGuard)
@Controller('g/:qrToken')
export class GuestStreamController {
  @Get('stream')
  stream(): never {
    return notImplemented('5.4');
  }
}
