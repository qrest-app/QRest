import { Module } from '@nestjs/common';
import { QrAccessModule } from '../qr-access/qr-access.module';
import { GuestRequestsController } from './guest-requests.controller';
import { StaffRequestsController } from './staff-requests.controller';
import { RequestsService } from './requests.service';
import { RequestLifecycleService } from './request-lifecycle.service';
import { SlaService } from './sla.service';

/** RequestsModule: see docs/design/arch/components.md, section 2. */
@Module({
  // QrTokenGuard on the guest routes.
  imports: [QrAccessModule],
  controllers: [GuestRequestsController, StaffRequestsController],
  providers: [RequestsService, RequestLifecycleService, SlaService],
  exports: [RequestsService, RequestLifecycleService, SlaService],
})
export class RequestsModule {}
