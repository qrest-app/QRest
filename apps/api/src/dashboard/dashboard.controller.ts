import { Controller, Get } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { notImplemented } from '../common/not-implemented';
import { Roles } from '../auth/decorators';

/**
 * Routes of DashboardModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Roles(UserRole.MANAGER, UserRole.ADMIN)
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
