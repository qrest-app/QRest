import 'reflect-metadata';
import { createServer, type Server } from 'node:http';
import express, { type Express } from 'express';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from './app.module';
import { assertProductionSettings, webOrigin } from './config';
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
 *
 * `httpServer` is the Node server main.ts listens on. Socket.IO (namespace
 * /staff, WBS 5.4) is attached to it: Nest's own HTTP server wraps only
 * `nestServer` and never listens, so a socket attached there would be
 * unreachable. The tests use `server` through supertest and open no socket.
 */
export function createHttpApp(): { server: Express; httpServer: Server; ready: Promise<INestApplication> } {
  assertProductionSettings();

  const server = express();
  const httpServer = createServer(server);

  const nestServer = express();
  // Both Express apps answer the same response (the outer one hands every request
  // to nestServer), and each would add "X-Powered-By: Express", so both turn it off.
  server.disable('x-powered-by');
  nestServer.disable('x-powered-by');
  const ready = NestFactory.create(AppModule, new ExpressAdapter(nestServer), {
    logger: process.env.NODE_ENV === 'test' ? false : ['error', 'warn'],
    // CORS for the REST routes and the guest SSE stream: the web app runs on
    // another origin (config.ts, webOrigin). Given here, not through
    // app.enableCors() after start-up, so the CORS middleware is registered
    // before the routes and also answers their responses, not only preflights.
    // Authentication is a Bearer header, never a cookie, so no credentials.
    // Socket.IO /staff needs nothing: the web app connects with the WebSocket
    // transport only, which browsers do not check against CORS, and the
    // handshake is authenticated by the token in `auth`, not by a cookie.
    cors: { origin: webOrigin(), credentials: false, maxAge: 600 },
  }).then(async (app) => {
    // Before init(): init() connects the gateways through this adapter.
    app.useWebSocketAdapter(new IoAdapter(httpServer));
    await app.init();
    return app;
  });
  // A failed start is reported to the caller of `ready` (main.ts exits with it)
  // and to every request (next(err) -> 500); this line only stops Node from also
  // reporting it as an unhandled rejection when no request has come in yet.
  ready.catch(() => undefined);

  // Security headers from the ZAP baseline scan on staging (#15 D6), set first on
  // the outer app so every answer has them: routes, 404s, errors, CORS preflights
  // and the guest SSE stream.
  // - nosniff: the browser uses the declared Content-Type and never guesses one,
  //   so a JSON answer or an uploaded photo is never run as a script or page.
  // - HSTS: after one HTTPS answer the browser uses only HTTPS for this host for a
  //   year. Render already serves HTTPS only; this stops a first plain-HTTP request
  //   later. Browsers ignore the header on plain HTTP (RFC 6797 8.1), so local
  //   development on http://localhost is not affected. No includeSubDomains: the
  //   API host has no subdomains of its own.
  server.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    next();
  });

  // The logging middleware sits on the outer app, in front of Nest, so it also
  // logs requests that Nest answers with 404 or that fail before a controller.
  const logging = new RequestLoggingMiddleware();
  server.use((req, res, next) => logging.use(req, res, next));
  server.use((req, res, next) => {
    ready.then(() => nestServer(req, res, next), next);
  });

  return { server, httpServer, ready };
}
