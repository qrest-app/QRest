import { Controller, Get, Patch, Post } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { notImplemented } from '../common/not-implemented';
import { Roles } from '../auth/decorators';

/**
 * Routes of RequestsModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Controller()
export class StaffRequestsController {
  @Get('staff/requests')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  queue(): never {
    return notImplemented('5.3');
  }

  @Get('requests/:id')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  read(): never {
    return notImplemented('5.3');
  }

  @Get('requests/:id/history')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  history(): never {
    return notImplemented('5.3');
  }

  @Get('requests/:id/photo')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  photo(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/claim')
  @Roles(UserRole.STAFF)
  claim(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/release')
  @Roles(UserRole.STAFF)
  release(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/start')
  @Roles(UserRole.STAFF)
  start(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/complete')
  @Roles(UserRole.STAFF)
  complete(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/reassign')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  reassign(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/cancel')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  cancel(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/transition')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  transition(): never {
    return notImplemented('5.3');
  }

  @Patch('requests/:id/category')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  changeCategory(): never {
    return notImplemented('5.3');
  }

  @Patch('requests/:id/priority')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  changePriority(): never {
    return notImplemented('5.3');
  }
}
