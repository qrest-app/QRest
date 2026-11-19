'use strict';

/**
 * Shared database setup for the acceptance suite.
 *
 * The suite runs with --runInBand, so the one test database is never touched by
 * two files at the same time. The database is reset to the seed before EVERY
 * test; each test then creates exactly the rows it needs through the fixtures.
 *
 * Reset is per test (not per file): count-based tests such as US-DASH-06 3
 * ("nothing matches -> 0") must not see rows an earlier test in the same file
 * created. Güney's note said "before each test file"; per test is the safe
 * superset and is flagged in the PR.
 *
 * Wired through Jest `setupFilesAfterEnv` in the root package.json.
 */

const { resetDatabase, disconnect } = require('./fixtures');

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnect();
});
