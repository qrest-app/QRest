import { Logger } from '@nestjs/common';
import { GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Readable } from 'stream';
import type { R2Settings } from '../config';
import { PhotoFile, StorageService } from './storage.service';

/**
 * StorageService on the private Cloudflare R2 bucket, through R2's S3-compatible
 * API (components.md section 3, "API -> R2 bucket").
 *
 * The bucket stays private: no public URL and no pre-signed link is ever made
 * (D-FORM-2, components.md 5.3 "Photos pass through the API").
 *
 * Time limits: a guest waits for the photo upload before the request is created,
 * and the confirmation must arrive within 5 seconds (US-AI-04 4.3). So one attempt
 * may take at most 1 s to connect and 3 s in total, with one retry for a short
 * network fault; after that the guest gets HTTP 503 and nothing is saved.
 */
export class R2StorageService extends StorageService {
  private readonly logger = new Logger(R2StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(settings: R2Settings) {
    super();
    this.bucket = settings.bucket;
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${settings.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
      maxAttempts: 2,
      requestHandler: { connectionTimeout: 1000, requestTimeout: 3000 },
    });
  }

  async putPhoto(file: PhotoFile): Promise<string> {
    const key = this.newKey(file.contentType);
    try {
      await this.client.send(
        new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: file.buffer, ContentType: file.contentType }),
      );
    } catch (err) {
      // The cause goes to the log only; the guest gets the code (D-I18N-3).
      this.logger.warn(`putPhoto failed: ${err instanceof Error ? err.name : String(err)}`);
      throw StorageService.unavailable();
    }
    return key;
  }

  async getPhoto(imageObjectKey: string): Promise<Readable> {
    this.assertKey(imageObjectKey);
    try {
      const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: imageObjectKey }));
      // In Node.js the body of GetObject is a Readable stream.
      return result.Body as Readable;
    } catch (err) {
      if (err instanceof NoSuchKey) throw StorageService.notFound();
      this.logger.warn(`getPhoto failed: ${err instanceof Error ? err.name : String(err)}`);
      throw StorageService.unavailable();
    }
  }
}
