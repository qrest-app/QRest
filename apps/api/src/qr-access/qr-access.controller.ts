import { Controller, Get } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';
import { Public } from '../auth/decorators';

/**
 * Routes of QrAccessModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
// Guests have no login; QrTokenGuard checks the room token (components.md 2.2).
@Public()
@Controller('g/:qrToken')
export class QrAccessController {
  @Get('resolve')
  resolve(): never {
    return notImplemented('5.3');
  }
}
