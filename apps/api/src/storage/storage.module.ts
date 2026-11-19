import { Module } from '@nestjs/common';
import { tmpdir } from 'os';
import { join } from 'path';
import { r2Settings } from '../config';
import { LocalStorageService } from './local-storage.service';
import { R2StorageService } from './r2-storage.service';
import { StorageService } from './storage.service';

/**
 * StorageModule: see docs/design/arch/components.md, section 2.
 *
 * The R2 bucket when its settings exist (always in production, config.ts);
 * otherwise a local folder: LOCAL_PHOTO_DIR, or `qrest-photos` in the system's
 * temporary folder, so no photo is ever written into the repository.
 */
@Module({
  providers: [
    {
      provide: StorageService,
      useFactory: (): StorageService => {
        const r2 = r2Settings();
        if (r2) return new R2StorageService(r2);
        return new LocalStorageService(process.env.LOCAL_PHOTO_DIR ?? join(tmpdir(), 'qrest-photos'));
      },
    },
  ],
  exports: [StorageService],
})
export class StorageModule {}
