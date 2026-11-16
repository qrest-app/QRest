import { Controller, Patch, Post } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of AdminModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Controller('admin/staff')
export class StaffAccountsController {
  @Post()
  create(): never {
    return notImplemented('5.3');
  }

  @Patch(':username')
  update(): never {
    return notImplemented('5.3');
  }

  @Post(':username/deactivate')
  deactivate(): never {
    return notImplemented('5.3');
  }

  @Post(':username/password')
  setPassword(): never {
    return notImplemented('5.3');
  }
}
