import { Module } from '@nestjs/common';
import { QrAccessController } from './qr-access.controller';
import { QrTokenService } from './qr-token.service';
import { QrTokenGuard } from './qr-token.guard';

/** QrAccessModule: see docs/design/arch/components.md, section 2. */
@Module({
  controllers: [QrAccessController],
  providers: [QrTokenService, QrTokenGuard],
  exports: [QrTokenService, QrTokenGuard],
})
export class QrAccessModule {}
