/**
 * An API answer that is not 2xx. The API sends `{ code, message }`, `code` from
 * `ApiErrorCode` in @qrest/shared (components.md section 3, D-I18N-3); a
 * VALIDATION_FAILED answer adds `errors: { <field>: FieldErrorCode }`. The screens
 * turn `code`, or the HTTP status when there is no code, into a sentence of the
 * message catalogue. `message` is never shown: it is in the API's language, not
 * the user's.
 */
import { ApiErrorCode, FieldErrorCode } from '@qrest/shared';

export class ApiError extends Error {
  readonly code: ApiErrorCode | undefined;

  constructor(
    readonly status: number,
    code: string | undefined,
    readonly body: unknown,
  ) {
    super(`API ${status}${code ? ` ${code}` : ''}`);
    this.name = 'ApiError';
    this.code = isApiErrorCode(code) ? code : undefined;
  }

  /** The reason of one field in a VALIDATION_FAILED answer, e.g. `fieldError('departmentId') === 'REQUIRED'`. */
  fieldError(field: string): FieldErrorCode | undefined {
    if (this.code !== ApiErrorCode.VALIDATION_FAILED) return undefined;
    const errors = (this.body as { errors?: Record<string, unknown> } | undefined)?.errors;
    const value = errors?.[field];
    return isFieldErrorCode(value) ? value : undefined;
  }
}

/** The network or the server could not be reached at all. */
export class NetworkError extends Error {
  constructor() {
    super('network');
    this.name = 'NetworkError';
  }
}

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return (Object.values(ApiErrorCode) as unknown[]).includes(value);
}

function isFieldErrorCode(value: unknown): value is FieldErrorCode {
  return (Object.values(FieldErrorCode) as unknown[]).includes(value);
}

/**
 * Error codes the staff, manager and admin screens can receive, each with its own
 * sentence (`staff.errors.code.<CODE>` in both locale files). Typed against
 * ApiErrorCode, so a code renamed in @qrest/shared breaks the build. The guest
 * codes (QR_TOKEN_INVALID, REQUEST_NOT_VISIBLE, PHOTO_STORAGE_UNAVAILABLE) are
 * not here; any other code falls back to the HTTP status.
 */
const STAFF_CODES: ReadonlySet<ApiErrorCode> = new Set([
  ApiErrorCode.VALIDATION_FAILED,
  ApiErrorCode.INVALID_CREDENTIALS,
  ApiErrorCode.UNAUTHENTICATED,
  ApiErrorCode.REFRESH_TOKEN_INVALID,
  ApiErrorCode.OTHER_DEPARTMENT,
  ApiErrorCode.NOT_REQUEST_OWNER,
  ApiErrorCode.ACTOR_NOT_ALLOWED,
  ApiErrorCode.INVALID_TRANSITION,
  ApiErrorCode.ALREADY_EXISTS,
  ApiErrorCode.LAST_ADMIN,
  ApiErrorCode.HAS_OPEN_REQUESTS,
  ApiErrorCode.FORBIDDEN_ROLE,
  ApiErrorCode.NOT_FOUND,
  ApiErrorCode.NOT_IMPLEMENTED,
  ApiErrorCode.INTERNAL_ERROR,
]);

/** Message catalogue key for an error, by code first and HTTP status second. */
export function errorKey(error: unknown): string {
  if (error instanceof NetworkError) return 'errors.network';
  if (error instanceof ApiError) {
    if (error.code && STAFF_CODES.has(error.code)) return `errors.code.${error.code}`;
    switch (error.status) {
      case 400:
        return 'errors.http400';
      case 401:
        return 'errors.http401';
      case 403:
        return 'errors.http403';
      case 404:
        return 'errors.http404';
      case 409:
        return 'errors.http409';
      default:
        return 'errors.unknown';
    }
  }
  return 'errors.unknown';
}
