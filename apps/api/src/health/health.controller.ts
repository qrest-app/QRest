import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';

/** Version of apps/api/package.json, read once at start-up (dist/health -> apps/api). */
const { version } = JSON.parse(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8')) as {
  version: string;
};

type CheckResult = 'up' | 'down';

/**
 * GET /health (US-CICD-03, D-CICD-3, D-CICD-4).
 *
 * The pipeline calls it after a deployment and Fly.io calls it to restart an
 * instance that stops answering. It needs no login and returns only the status,
 * the version and the result of each check, never configuration.
 *
 * When the global JwtAuthGuard is added (WBS 5.3), this route gets @Public().
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    const database = await this.checkDatabase();
    const healthy = database === 'up';
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: healthy ? 'ok' : 'down',
      version: process.env.APP_VERSION ?? version,
      checks: { database },
    };
  }

  /** "SELECT 1" with a time limit, so a hanging database cannot hang the health check. */
  private async checkDatabase(): Promise<CheckResult> {
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), 2000).unref(),
    );
    try {
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
      return 'up';
    } catch {
      return 'down';
    }
  }
}
