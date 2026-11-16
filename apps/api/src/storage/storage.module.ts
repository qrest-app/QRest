import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';

/** StorageModule: see docs/design/arch/components.md, section 2. */
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
