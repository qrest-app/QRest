import { NotImplementedException } from '@nestjs/common';

/**
 * Body of a route that exists in the design but is not built yet.
 *
 * It answers HTTP 501 and names the WBS package that builds it. Before the
 * skeleton, src/app.js answered such routes with an empty HTTP 200; 501 keeps the
 * same idea (the route exists, its rule does not) and says so explicitly, so a
 * test fails with "expected 401, got 501" instead of passing by accident on an
 * empty 200.
 */
export function notImplemented(workPackage: string): never {
  throw new NotImplementedException(`Not implemented yet (WBS ${workPackage}).`);
}
