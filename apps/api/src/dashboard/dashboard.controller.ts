import { Controller, Get, Query } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { Roles } from '../auth/decorators';
import { DashboardService } from './dashboard.service';

/**
 * Routes of DashboardModule (components.md, section 2). Managers and admins only
 * (US-DASH-07). Query: `from`, `to` (YYYY-MM-DD, hotel days, both ends included),
 * `categoryId`, `staffId`; all optional (default: last 7 days, all).
 */
@Roles(UserRole.MANAGER, UserRole.ADMIN)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('metrics')
  async metrics(@Query() query: Record<string, unknown>) {
    return this.dashboard.metrics(await this.dashboard.filter(query));
  }

  @Get('staff')
  async staff(@Query() query: Record<string, unknown>) {
    return this.dashboard.staffPerformance(await this.dashboard.filter(query));
  }
}
