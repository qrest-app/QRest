import { Logger } from '@nestjs/common';
import { GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client, S3ServiceException } from '@aws-sdk/client-s3';
import type { Readable } from 'stream';
import type { S3Settings } from '../config';
import { PhotoFile, StorageService } from './storage.service';

/**
 * StorageService on a private bucket of an S3-compatible service (components.md
 * section 3, "API -> Photo bucket"). The deployment uses Tigris; the endpoint comes
 * from S3_ENDPOINT, so the code names no provider.
 *
 * Client options follow Tigris's documentation for the AWS SDK for JavaScript:
 * endpoint https://t3.storage.dev, region "auto", virtual-hosted addressing (the
 * SDK's default; path style stays off).
 *
 * Checksums: since version 3.729 the SDK adds a CRC32 checksum to every upload
 * (`x-amz-sdk-checksum-algorithm`, `x-amz-checksum-crc32`). Not every
 * S3-compatible service accepts these headers, and Tigris's documentation does
 * not cover them. `WHEN_REQUIRED` sends a checksum only where the operation
 * demands one; PutObject does not, so the upload goes out as before 3.729. The
 * body is still covered by the signature (`x-amz-content-sha256`) and by TLS.
 *
 * The bucket stays private: no public URL and no pre-signed link is ever made
 * (D-FORM-2, components.md 5.3 "Photos pass through the API").
 *
 * Time limits: a guest waits for the photo upload before the request is created,
 * and the confirmation must arrive within 5 seconds (US-AI-04 4.3). So one attempt
 * may take at most 1 s to connect and 3 s in total, with one retry for a short
 * network fault; after that the guest gets HTTP 503 and nothing is saved.
 */
export class S3StorageService extends StorageService {
  private readonly logger = new Logger(S3StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(settings: S3Settings) {
    super();
    this.bucket = settings.bucket;
    this.client = new S3Client({
      region: 'auto',
      endpoint: settings.endpoint,
      credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
      requestChecksumCalculation: 'WHEN_REQUIRED',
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
      this.logger.warn(`putPhoto failed: ${S3StorageService.describe(err)}`);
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
      this.logger.warn(`getPhoto failed: ${S3StorageService.describe(err)}`);
      throw StorageService.unavailable();
    }
  }

  /**
   * The error name and, for an answer of the service, its HTTP status, for the log
   * only. 403 points at the keys or the signature, 404 at the bucket name, no status
   * at the network. The message of the service is left out: it can echo the request.
   */
  private static describe(err: unknown): string {
    if (err instanceof S3ServiceException) return `${err.name} (HTTP ${err.$metadata.httpStatusCode ?? '?'})`;
    return err instanceof Error ? err.name : String(err);
  }
}
