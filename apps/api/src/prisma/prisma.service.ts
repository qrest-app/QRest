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

let shared: PrismaService | undefined;

/**
 * One PrismaService, and so one connection pool, per process.
 *
 * A pool belongs to the process, not to one Nest application. The running server
 * builds one application, so nothing changes there. The test suite builds a new
 * application for every test (`createApp()` in `beforeEach`) and never closes
 * one; with a pool per application the open connections grew with every test
 * until PostgreSQL refused new ones ("sorry, too many clients already", HTTP 500).
 *
 * After a $disconnect (one application closed), Prisma connects again on the next
 * query, so another application that shares the client keeps working.
 */
export function sharedPrismaService(): PrismaService {
  shared ??= new PrismaService();
  return shared;
}
