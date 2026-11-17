const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True for a UUID string. Ids from a URL or a body are checked with this before
 * they reach a query: PostgreSQL rejects a non-UUID value for a UUID column with
 * an error, which would become an HTTP 500 instead of a 400 or 404.
 */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}
