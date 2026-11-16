import { Controller, Delete, Post } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of AdminModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.6 builds it; the parameters are added together with the rule.
 */
@Controller('admin/rooms')
export class RoomsController {
  @Post()
  create(): never {
    return notImplemented('5.6');
  }

  @Delete(':number')
  deactivate(): never {
    return notImplemented('5.6');
  }
}
