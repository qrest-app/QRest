import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { ApiErrorCode } from '@qrest/shared';

/** Code for an HttpException that was not thrown as an ApiException (Nest's own 404, the 501 of notImplemented). */
const CODE_BY_STATUS: Partial<Record<number, ApiErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ApiErrorCode.VALIDATION_FAILED,
  [HttpStatus.UNAUTHORIZED]: ApiErrorCode.UNAUTHENTICATED,
  [HttpStatus.FORBIDDEN]: ApiErrorCode.FORBIDDEN_ROLE,
  [HttpStatus.NOT_FOUND]: ApiErrorCode.NOT_FOUND,
  // multer: an upload over the hard limit of GuestRequestsController.
  [HttpStatus.PAYLOAD_TOO_LARGE]: ApiErrorCode.VALIDATION_FAILED,
  [HttpStatus.NOT_IMPLEMENTED]: ApiErrorCode.NOT_IMPLEMENTED,
};

/**
 * Global filter: every error response has the body `{ code, message }` (D-I18N-3,
 * components.md section 3).
 *
 * - ApiException: its body already has a code and is sent unchanged.
 * - Other HttpException: the code comes from the status (table above).
 * - Anything else is a bug: HTTP 500 with a fixed message. The real error is
 *   logged, but its text never reaches the client, because it can contain SQL,
 *   file paths or other internals.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null && 'code' in body) {
        res.status(status).json(body);
        return;
      }
      res.status(status).json({
        code: CODE_BY_STATUS[status] ?? ApiErrorCode.INTERNAL_ERROR,
        message: exception.message,
      });
      return;
    }

    this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      code: ApiErrorCode.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
