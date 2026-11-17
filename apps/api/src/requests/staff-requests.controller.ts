import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { UserRole } from '@qrest/shared';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser, Roles } from '../auth/decorators';
import { bodyField } from '../common/validation';
import { StorageService } from '../storage/storage.service';
import { historyRecordJson, RequestWithRelations, staffRequestJson } from './request-json';
import { RequestLifecycleService } from './request-lifecycle.service';
import { RequestsService } from './requests.service';
import { SlaService } from './sla.service';

/**
 * Staff, manager and admin routes of RequestsModule (components.md 2; roles from
 * the table in section 2.2). Method names follow backend-services.puml; body
 * field names follow its parameter names (decision of Güney): `staffId`,
 * `status`, `categoryId`, `priority`.
 *
 * Every POST answers 200 with the changed request: these routes change a
 * request, they create nothing.
 */
@Controller()
export class StaffRequestsController {
  constructor(
    private readonly requests: RequestsService,
    private readonly lifecycle: RequestLifecycleService,
    private readonly sla: SlaService,
  ) {}

  @Get('staff/requests')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  async queue(@CurrentUser() user: AuthUser) {
    const now = new Date();
    const requests = await this.requests.listQueue(user);
    return { requests: requests.map((r) => this.json(r, now)) };
  }

  @Get('requests/:id')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  async read(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.json(await this.requests.read(user, id));
  }

  @Get('requests/:id/history')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  async history(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const { records, usernames } = await this.requests.history(user, id);
    return { records: records.map((r) => historyRecordJson(r, usernames)) };
  }

  /** Same headers as the guest photo route (D-FORM-2). */
  @Get('requests/:id/photo')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  async photo(@CurrentUser() user: AuthUser, @Param('id') id: string, @Res({ passthrough: true }) res: Response) {
    const request = await this.requests.read(user, id);
    const stream = await this.requests.openPhoto(request);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(stream, { type: StorageService.contentTypeOf(request.imageObjectKey!) });
  }

  @Post('requests/:id/claim')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STAFF)
  async claim(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.json(await this.lifecycle.claim(user, id));
  }

  @Post('requests/:id/release')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STAFF)
  async release(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.json(await this.lifecycle.release(user, id));
  }

  @Post('requests/:id/start')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STAFF)
  async start(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.json(await this.lifecycle.start(user, id));
  }

  @Post('requests/:id/complete')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STAFF)
  async complete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.json(await this.lifecycle.complete(user, id));
  }

  /** Body `{ staffId }` (decision of Güney). */
  @Post('requests/:id/reassign')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  async reassign(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: unknown) {
    return this.json(await this.lifecycle.reassign(user, id, bodyField(body, 'staffId')));
  }

  @Post('requests/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  async cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.json(await this.lifecycle.cancel(user, id));
  }

  /** Body `{ status }`, plus `{ staffId }` when a manager moves a CREATED request to ASSIGNED. */
  @Post('requests/:id/transition')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  async transition(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: unknown) {
    return this.json(
      await this.lifecycle.transition(user, id, bodyField(body, 'status'), bodyField(body, 'staffId')),
    );
  }

  @Patch('requests/:id/category')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  async changeCategory(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: unknown) {
    return this.json(await this.lifecycle.changeCategory(user, id, bodyField(body, 'categoryId')));
  }

  @Patch('requests/:id/priority')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN)
  async changePriority(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: unknown) {
    return this.json(await this.lifecycle.changePriority(user, id, bodyField(body, 'priority')));
  }

  /** The staff view, with the breach flag from the one breach rule (SlaService.isBreached, components.md 5.2). */
  private json(request: RequestWithRelations, now = new Date()) {
    return staffRequestJson(request, this.sla.isBreached(request, now));
  }
}
