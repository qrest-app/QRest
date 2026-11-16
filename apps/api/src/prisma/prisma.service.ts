import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * The only data access class (components.md, section 2; no repository classes).
 *
 * It does not connect in onModuleInit: Prisma connects on the first query. So the
 * API starts even when the database is unreachable, and /health can report the
 * database as down (US-CICD-03 scenario 3.2) instead of the process not starting.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
