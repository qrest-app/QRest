import { randomUUID } from 'crypto';
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { REQUEST_ID_HEADER } from '@qrest/shared';

/**
 * One JSON log line per HTTP request (US-CICD-04, D-CICD-5).
 *
 * The line is written when the response is finished, because only then are the
 * status code and the duration known. It goes to standard output: the hosting
 * platform (Fly.io) collects standard output, so no log file or log package is
 * needed.
 *
 * What is never logged: the body (it holds passwords and tokens), the headers
 * (Authorization holds the access token) and the QR token, which is replaced by
 * the placeholder ":qrToken" in the path.
 */
@Injectable()
export class RequestLoggingMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const started = process.hrtime.bigint();
    const requestId = randomUUID();
    res.setHeader(REQUEST_ID_HEADER, requestId);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
      const line = {
        timestamp: new Date().toISOString(),
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        requestId,
        method: req.method,
        path: maskPath(req.originalUrl),
        status: res.statusCode,
        durationMs: Math.round(durationMs * 10) / 10,
      };
      process.stdout.write(`${JSON.stringify(line)}\n`);
    });

    next();
  }
}

/** "/g/<token>/requests?x=1" -> "/g/:qrToken/requests". The query string is dropped. */
export function maskPath(url: string): string {
  const path = url.split('?')[0];
  return path.replace(/^\/g\/[^/]+/, '/g/:qrToken');
}
