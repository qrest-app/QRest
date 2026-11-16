import { Module } from '@nestjs/common';
import { GuestStreamController } from './guest-stream.controller';
import { RealtimeService } from './realtime.service';
import { RealtimeGateway } from './realtime.gateway';

/** RealtimeModule: see docs/design/arch/components.md, section 2. */
@Module({
  controllers: [GuestStreamController],
  providers: [RealtimeService, RealtimeGateway],
  exports: [RealtimeService, RealtimeGateway],
})
export class RealtimeModule {}
