import { Controller, Get, Patch, Post } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of RequestsModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Controller()
export class StaffRequestsController {
  @Get('staff/requests')
  queue(): never {
    return notImplemented('5.3');
  }

  @Get('requests/:id')
  read(): never {
    return notImplemented('5.3');
  }

  @Get('requests/:id/history')
  history(): never {
    return notImplemented('5.3');
  }

  @Get('requests/:id/photo')
  photo(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/claim')
  claim(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/release')
  release(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/start')
  start(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/complete')
  complete(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/reassign')
  reassign(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/cancel')
  cancel(): never {
    return notImplemented('5.3');
  }

  @Post('requests/:id/transition')
  transition(): never {
    return notImplemented('5.3');
  }

  @Patch('requests/:id/category')
  changeCategory(): never {
    return notImplemented('5.3');
  }

  @Patch('requests/:id/priority')
  changePriority(): never {
    return notImplemented('5.3');
  }
}
