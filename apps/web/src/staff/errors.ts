/**
 * An API answer that is not 2xx. The API sends `{ code, message }` (components.md
 * section 3); the screens turn `code`, or the HTTP status when the code is
 * unknown, into a sentence of the message catalogue (D-I18N-3). `message` is
 * never shown: it is in the API's language, not the user's.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    readonly body: unknown,
  ) {
    super(`API ${status}${code ? ` ${code}` : ''}`);
    this.name = 'ApiError';
  }
}

/** The network or the server could not be reached at all. */
export class NetworkError extends Error {
  constructor() {
    super('network');
    this.name = 'NetworkError';
  }
}

/** Message catalogue key for an error, by code first and HTTP status second. */
export function errorKey(error: unknown): string {
  if (error instanceof NetworkError) return 'errors.network';
  if (error instanceof ApiError) {
    if (error.code && KNOWN_CODES.has(error.code)) return `errors.code.${error.code}`;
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

/**
 * Error codes with their own sentence. Only INVALID_CREDENTIALS is fixed so far
 * (log-in-and-out.puml); the others are proposals until the API names its codes
 * in packages/shared (components.md section 1). An unknown code falls back to
 * the HTTP status, so a new code never shows an empty message.
 */
const KNOWN_CODES = new Set([
  'INVALID_CREDENTIALS',
  'ROOM_EXISTS',
  'USERNAME_EXISTS',
  'DEPARTMENT_REQUIRED',
  'INVALID_TARGET_MINUTES',
  'OPEN_REQUESTS',
  'LAST_ADMIN',
  'INVALID_DATE_RANGE',
  'INVALID_TRANSITION',
  'NOT_OWNER',
  'OTHER_DEPARTMENT',
  'CATEGORY_LOCKED',
]);
