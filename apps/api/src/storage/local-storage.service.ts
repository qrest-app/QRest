import { Logger } from '@nestjs/common';
import { createReadStream } from 'fs';
import { mkdir, stat, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import type { Readable } from 'stream';
import { PhotoFile, StorageService } from './storage.service';

/**
 * StorageService on the local disk, for tests and local work (never in
 * production, see config.ts). Same two methods and the same keys as
 * R2StorageService, so the code above it cannot tell the difference.
 *
 * Files go to `<root>/<key>`, for example `<root>/photos/<uuid>.jpg`. Nothing is
 * served from this folder directly; the photo routes still check the login or the
 * room token first.
 */
export class LocalStorageService extends StorageService {
  private readonly logger = new Logger(LocalStorageService.name);

  constructor(private readonly root: string) {
    super();
  }

  async putPhoto(file: PhotoFile): Promise<string> {
    const key = this.newKey(file.contentType);
    const path = join(this.root, key);
    try {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, file.buffer);
    } catch (err) {
      this.logger.warn(`putPhoto failed: ${String(err)}`);
      throw StorageService.unavailable();
    }
    return key;
  }

  async getPhoto(imageObjectKey: string): Promise<Readable> {
    this.assertKey(imageObjectKey);
    const path = join(this.root, imageObjectKey);
    try {
      await stat(path);
    } catch {
      throw StorageService.notFound();
    }
    return createReadStream(path);
  }
}
