import { Module } from '@nestjs/common';
import { tmpdir } from 'os';
import { join } from 'path';
import { s3Settings } from '../config';
import { LocalStorageService } from './local-storage.service';
import { S3StorageService } from './s3-storage.service';
import { StorageService } from './storage.service';

/**
 * StorageModule: see docs/design/arch/components.md, section 2.
 *
 * The S3-compatible photo bucket when its settings exist (always in production,
 * config.ts); otherwise a local folder: LOCAL_PHOTO_DIR, or `qrest-photos` in the
 * system's temporary folder, so no photo is ever written into the repository.
 */
@Module({
  providers: [
    {
      provide: StorageService,
      useFactory: (): StorageService => {
        const s3 = s3Settings();
        if (s3) return new S3StorageService(s3);
        return new LocalStorageService(process.env.LOCAL_PHOTO_DIR ?? join(tmpdir(), 'qrest-photos'));
      },
    },
  ],
  exports: [StorageService],
})
export class StorageModule {}
