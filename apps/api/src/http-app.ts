import 'reflect-metadata';
import express, { type Express } from 'express';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from './app.module';
import { assertProductionSettings } from './config';
import { RequestLoggingMiddleware } from './request-logging.middleware';

/**
 * Builds the HTTP application. Used by main.ts (the running server) and by
 * src/app.js (the test suite), so the tests exercise the same app that runs.
 *
 * Why it is synchronous although Nest starts asynchronously: the tests call
 * `createApp()` and use the result at once with supertest, and US-CICD-05 expects
 * `createApp()` itself to throw when a production secret is missing. So the
 * settings are checked synchronously, an Express app is returned at once, and
 * every request waits until Nest has finished starting before it is handled.
 */
export function createHttpApp(): { server: Express; ready: Promise<INestApplication> } {
  assertProductionSettings();

  const nestServer = express();
  const ready = NestFactory.create(AppModule, new ExpressAdapter(nestServer), {
    logger: process.env.NODE_ENV === 'test' ? false : ['error', 'warn'],
  }).then(async (app) => {
    await app.init();
    return app;
  });
  // A failed start is reported to the caller of `ready` (main.ts exits with it)
  // and to every request (next(err) -> 500); this line only stops Node from also
  // reporting it as an unhandled rejection when no request has come in yet.
  ready.catch(() => undefined);

  const server = express();
  // The logging middleware sits on the outer app, in front of Nest, so it also
  // logs requests that Nest answers with 404 or that fail before a controller.
  const logging = new RequestLoggingMiddleware();
  server.use((req, res, next) => logging.use(req, res, next));
  server.use((req, res, next) => {
    ready.then(() => nestServer(req, res, next), next);
  });

  return { server, ready };
}
