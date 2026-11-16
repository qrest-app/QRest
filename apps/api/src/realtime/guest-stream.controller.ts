import { Controller, Get } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of RealtimeModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.4 builds it; the parameters are added together with the rule.
 */
@Controller('g/:qrToken')
export class GuestStreamController {
  @Get('stream')
  stream(): never {
    return notImplemented('5.4');
  }
}
