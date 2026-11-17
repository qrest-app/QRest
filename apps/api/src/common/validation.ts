import { HttpStatus } from '@nestjs/common';
import { ApiErrorCode } from '@qrest/shared';
import { ApiException } from './api-exception';

/**
 * Reads a required, non-empty string field from a JSON body. Throws HTTP 400 with
 * `{ code: VALIDATION_FAILED, errors: { <field>: 'REQUIRED' } }` otherwise, so the
 * Web app can mark the field (D-I18N-3).
 *
 * Hand-written on purpose: components.md section 6 lists no validation package,
 * and the bodies of this API are small.
 */
export function requireString(body: unknown, field: string): string {
  const value = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[field] : undefined;
  if (typeof value !== 'string' || value.length === 0) {
    throw new ApiException(HttpStatus.BAD_REQUEST, ApiErrorCode.VALIDATION_FAILED, `${field} is required`, {
      errors: { [field]: 'REQUIRED' },
    });
  }
  return value;
}

/** One field of a JSON body, unchecked; the service that uses it checks it. */
export function bodyField(body: unknown, field: string): unknown {
  return typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[field] : undefined;
}
