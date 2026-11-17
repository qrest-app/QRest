import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { Public, Roles } from '../auth/decorators';
import { categoryJson } from './admin-json';
import { CategoriesService, CategoryOption } from './categories.service';

/**
 * Category routes of AdminModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Admins only, except the public list.
 */
@Roles(UserRole.ADMIN)
@Controller()
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  /** The guest form reads the categories without a login (components.md 2.2). */
  @Public()
  @Get('categories')
  async listActive(@Query('lang') lang: unknown): Promise<{ categories: CategoryOption[] }> {
    return { categories: await this.categories.listActive(CategoriesService.parseLanguage(lang)) };
  }

  /** Body `{ nameTR, nameEN, departmentId, slaTargetMinutes }` (names of schema.prisma, decision of Güney). */
  @Post('admin/categories')
  async create(@Body() body: unknown) {
    return categoryJson(await this.categories.create(body));
  }

  @Patch('admin/categories/:id')
  async update(@Param('id') id: string, @Body() body: unknown) {
    return categoryJson(await this.categories.update(id, body));
  }

  /** "Remove" deactivates (D-ADMIN-1). */
  @Delete('admin/categories/:id')
  async deactivate(@Param('id') id: string) {
    return categoryJson(await this.categories.deactivate(id));
  }
}
