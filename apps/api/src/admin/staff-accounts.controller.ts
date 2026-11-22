import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { Roles } from '../auth/decorators';
import { userJson } from './admin-json';
import { StaffAccountsService } from './staff-accounts.service';

/**
 * Staff account routes of AdminModule (components.md, section 2). Admins only
 * (US-ADMIN-05). Answers never contain a password or its hash (US-AUTH-05 5.2).
 */
@Roles(UserRole.ADMIN)
@Controller('admin/staff')
export class StaffAccountsController {
  constructor(private readonly accounts: StaffAccountsService) {}

  /** Every account, inactive ones included (approved by Güney, PR #11). */
  @Get()
  async listAll() {
    const accounts = await this.accounts.listAll();
    return { staff: accounts.map((user) => ({ ...userJson(user), openRequests: user.openRequests })) };
  }

  @Post()
  async create(@Body() body: unknown) {
    return userJson(await this.accounts.create(body));
  }

  @Patch(':username')
  async update(@Param('username') username: string, @Body() body: unknown) {
    return userJson(await this.accounts.update(username, body));
  }

  @Post(':username/deactivate')
  @HttpCode(HttpStatus.OK)
  async deactivate(@Param('username') username: string) {
    return userJson(await this.accounts.deactivate(username));
  }

  @Post(':username/password')
  @HttpCode(HttpStatus.OK)
  async setPassword(@Param('username') username: string, @Body() body: unknown): Promise<void> {
    await this.accounts.setPassword(username, body);
  }
}
