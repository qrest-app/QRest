import { createHttpApp } from './http-app';

/** Starts the API on PORT (Fly.io sets it; 3000 for local development). */
async function main(): Promise<void> {
  // httpServer, not server.listen(): Socket.IO is attached to httpServer (http-app.ts).
  const { httpServer, ready } = createHttpApp();
  const app = await ready;
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3000);
  httpServer.listen(port, () => {
    process.stdout.write(`${JSON.stringify({ level: 'info', message: `API listening on ${port}` })}\n`);
  });
}

main().catch((err: unknown) => {
  process.stderr.write(`${String(err instanceof Error ? err.stack : err)}\n`);
  process.exit(1);
});
