import { Module } from '@nestjs/common';
import { RequestsModule } from '../requests/requests.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

/** DashboardModule: see docs/design/arch/components.md, section 2. */
@Module({
  // SlaService: the one breach rule (components.md 5.2).
  imports: [RequestsModule],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
