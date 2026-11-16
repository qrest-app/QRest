import { Controller, Get, Post } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of RequestsModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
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
