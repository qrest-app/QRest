import { Controller, Delete, Get, Patch, Post } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of AdminModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Controller()
export class CategoriesController {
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
