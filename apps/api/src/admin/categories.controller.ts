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

  /** Every category with both names, inactive ones included (approved by Güney, PR #11). */
  @Get('admin/categories')
  async listAll() {
    const categories = await this.categories.listAll();
    return { categories: categories.map((c) => ({ ...categoryJson(c), requestCount: c.requestCount })) };
  }

  /**
   * Id and name of each department (approved by Güney, PR #11). Every logged-in
   * role: the staff queue and the manager screens show department names too.
   * The stored name is a key (housekeeping, technical, roomService); the screens
   * translate it.
   */
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  @Get('departments')
  async listDepartments() {
    return { departments: await this.categories.listDepartments() };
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
