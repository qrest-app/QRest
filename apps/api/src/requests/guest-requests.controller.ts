import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';
import { Public } from '../auth/decorators';
import { QrTokenGuard } from '../qr-access/qr-token.guard';

/**
 * Routes of RequestsModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
// Guests have no login; QrTokenGuard checks the room token (components.md 2.2).
@Public()
@UseGuards(QrTokenGuard)
@Controller('g/:qrToken/requests')
export class GuestRequestsController {
  @Post()
  create(): never {
    return notImplemented('5.3');
  }

  @Get()
  list(): never {
    return notImplemented('5.3');
  }

  @Get(':id')
  read(): never {
    return notImplemented('5.3');
  }

  @Post(':id/cancel')
  cancel(): never {
    return notImplemented('5.3');
  }

  @Post(':id/rate')
  rate(): never {
    return notImplemented('5.3');
  }

  @Get(':id/photo')
  photo(): never {
    return notImplemented('5.3');
  }
}
