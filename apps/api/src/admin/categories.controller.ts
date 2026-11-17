import { Controller, Delete, Get, Patch, Post } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { notImplemented } from '../common/not-implemented';
import { Public, Roles } from '../auth/decorators';

/**
 * Routes of AdminModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Roles(UserRole.ADMIN)
@Controller()
export class CategoriesController {
  /** The guest form reads the categories without a login (components.md 2.2). */
  @Public()
  @Get('categories')
  listActive(): never {
    return notImplemented('5.3');
  }

  @Post('admin/categories')
  create(): never {
    return notImplemented('5.3');
  }

  @Patch('admin/categories/:id')
  update(): never {
    return notImplemented('5.3');
  }

  @Delete('admin/categories/:id')
  deactivate(): never {
    return notImplemented('5.3');
  }
}
