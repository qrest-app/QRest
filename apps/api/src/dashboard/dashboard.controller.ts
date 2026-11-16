import { Controller, Get } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of DashboardModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Controller('dashboard')
export class DashboardController {
  @Get('metrics')
  metrics(): never {
    return notImplemented('5.3');
  }

  @Get('staff')
  staff(): never {
    return notImplemented('5.3');
  }
}
