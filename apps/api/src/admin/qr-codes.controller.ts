import { Controller, Get, Post } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { notImplemented } from '../common/not-implemented';
import { Roles } from '../auth/decorators';

/**
 * Routes of AdminModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Roles(UserRole.ADMIN)
@Controller('admin/rooms')
export class QrCodesController {
  @Post('qr.pdf')
  pdf(): never {
    return notImplemented('5.3');
  }

  @Post(':number/qr')
  token(): never {
    return notImplemented('5.3');
  }

  @Get(':number/qr.png')
  png(): never {
    return notImplemented('5.3');
  }
}
