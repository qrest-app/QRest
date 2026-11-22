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
 * One PrismaService, and so one connection pool, per loaded copy of this module.
 *
 * A pool belongs to the process, not to one Nest application: each
 * `NestFactory.create()` builds new providers, so a plain provider would open a
 * new pool per application.
 * - Running server: this module is loaded once and builds one application, so
 *   there is one pool per process (no change).
 * - Test suite: every test builds a new application (`createApp()` in
 *   `beforeEach`) and never closes it. With a pool per application, the open
 *   connections grew with every test until PostgreSQL refused new ones ("sorry,
 *   too many clients already", seen as HTTP 500). Jest loads all modules again
 *   for every test file, so here the pool is shared per test file, not per
 *   process; the pools of earlier files in a worker stay open until the worker
 *   ends. That reduces the leak (peak 29 connections instead of over 73) but does
 *   not remove it; closing each application in the tests would.
 *
 * After a $disconnect (one application closed), Prisma connects again on the next
 * query, so another application that shares the client keeps working.
 */
export function sharedPrismaService(): PrismaService {
  shared ??= new PrismaService();
  return shared;
}
