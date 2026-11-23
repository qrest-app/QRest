import { HttpStatus } from '@nestjs/common';
import { ApiErrorCode, FieldErrorCode } from '@qrest/shared';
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

/**
 * Collects the invalid fields of one body or query string, so all of them are
 * reported in one HTTP 400: `{ code: VALIDATION_FAILED, errors: { <field>: FieldErrorCode } }`.
 * `source` only names the input in the message; clients read `code` and `errors`.
 */
export class FieldErrors {
  private readonly errors: Record<string, FieldErrorCode> = {};

  constructor(private readonly source: 'body' | 'query' = 'body') {}

  add(field: string, reason: FieldErrorCode): void {
    this.errors[field] ??= reason;
  }

  has(field: string): boolean {
    return field in this.errors;
  }

  throwIfAny(): void {
    if (Object.keys(this.errors).length === 0) return;
    throw new ApiException(HttpStatus.BAD_REQUEST, ApiErrorCode.VALIDATION_FAILED, `The ${this.source} has invalid fields`, {
      errors: this.errors,
    });
  }
}
