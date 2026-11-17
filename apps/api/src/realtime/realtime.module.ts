import { Module } from '@nestjs/common';
import { QrAccessModule } from '../qr-access/qr-access.module';
import { GuestStreamController } from './guest-stream.controller';
import { RealtimeService } from './realtime.service';
import { RealtimeGateway } from './realtime.gateway';

/** RealtimeModule: see docs/design/arch/components.md, section 2. */
@Module({
  // QrTokenGuard on GET /g/:qrToken/stream (components.md 2.1); no cycle.
  imports: [QrAccessModule],
  controllers: [GuestStreamController],
  providers: [RealtimeService, RealtimeGateway],
  exports: [RealtimeService, RealtimeGateway],
})
export class RealtimeModule {}
