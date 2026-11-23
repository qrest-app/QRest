import { HttpStatus } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Readable } from 'stream';
import { ApiErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';

/** Photo types a guest may send (D-FORM-3), with the file extension used in the object key. */
export const PHOTO_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;
export type PhotoContentType = keyof typeof PHOTO_TYPES;

/** A photo that RequestsService has already checked for type and size (D-FORM-3). */
export interface PhotoFile {
  buffer: Buffer;
  contentType: PhotoContentType;
}

/**
 * Key of a stored photo, `photos/<random uuid>.<ext>`. The key is made by the API,
 * never from the file name the guest sent, so a name like "../../etc/passwd"
 * never reaches the storage. The extension keeps the content type, so a photo
 * route can set Content-Type without a second lookup.
 */
const KEY_PATTERN = /^photos\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

/**
 * Stores and reads request photos (components.md section 2, StorageModule;
 * D-FORM-2: objects are never public, photo bytes reach a browser only through the
 * photo routes of RequestsModule).
 *
 * Abstract, and itself the injection token: services inject `StorageService` and
 * do not know where the bytes go. StorageModule picks the implementation:
 * - S3StorageService: the private photo bucket (S3 API; Tigris in the deployment),
 *   when the S3 settings exist.
 *   Always in production (config.ts).
 * - LocalStorageService: a folder on the local disk, for tests and local work.
 */
export abstract class StorageService {
  /** Stores the photo and returns its key for Request.imageObjectKey. HTTP 503 when the storage fails. */
  abstract putPhoto(file: PhotoFile): Promise<string>;

  /** The bytes of a stored photo. HTTP 404 for an unknown key, 503 when the storage fails. */
  abstract getPhoto(imageObjectKey: string): Promise<Readable>;

  /** Content-Type of a stored photo, read from its key. */
  static contentTypeOf(imageObjectKey: string): PhotoContentType {
    const ext = imageObjectKey.slice(imageObjectKey.lastIndexOf('.') + 1);
    const entry = Object.entries(PHOTO_TYPES).find(([, e]) => e === ext);
    return (entry?.[0] ?? 'image/jpeg') as PhotoContentType;
  }

  protected newKey(contentType: PhotoContentType): string {
    return `photos/${randomUUID()}.${PHOTO_TYPES[contentType]}`;
  }

  /** Refuses any key the API could not have made; a second line of defence against path tricks. */
  protected assertKey(imageObjectKey: string): void {
    if (!KEY_PATTERN.test(imageObjectKey)) throw StorageService.notFound();
  }

  static notFound(): ApiException {
    return new ApiException(HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND, 'Photo not found');
  }

  static unavailable(): ApiException {
    return new ApiException(
      HttpStatus.SERVICE_UNAVAILABLE,
      ApiErrorCode.PHOTO_STORAGE_UNAVAILABLE,
      'The photo storage is not available, try again',
    );
  }
}
