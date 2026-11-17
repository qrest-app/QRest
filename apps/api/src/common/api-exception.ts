import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiErrorCode } from '@qrest/shared';

/**
 * An error the API answers on purpose, with an error code (D-I18N-3).
 *
 * The body is `{ code, message, ...extra }`. `extra` carries the fields a story
 * asks for next to the code, for example the open requests that block a
 * deactivation (US-ADMIN-02 2.5); it must never hold a secret.
 *
 * Services throw this instead of Nest's built-in exceptions (UnauthorizedException
 * and so on), because those have no `code`. ApiExceptionFilter still gives a code
 * to a built-in exception that slips through, so the contract holds either way.
 */
export class ApiException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ApiErrorCode,
    message: string,
    extra: Record<string, unknown> = {},
  ) {
    super({ ...extra, code, message }, status);
  }
}
