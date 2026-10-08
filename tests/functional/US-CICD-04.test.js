'use strict';

/**
 * US-CICD-04 — Find out what happened from the logs (cicd-deployment.md)
 *
 * Every request leaves exactly one JSON log line with a request id, the id is
 * returned to the caller, and no log line contains a credential (D-CICD-5).
 *
 * The tests capture what the application writes to standard output.
 *
 * FAIL-BY-DESIGN: the stub writes no log line.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken, ACCOUNTS } = require('../support/helpers');

let app;
let written;
let spy;

beforeEach(() => {
  app = createApp();
  written = [];
  spy = jest.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    written.push(String(chunk));
    return true;
  });
});

afterEach(() => {
  spy.mockRestore();
});

/** The captured output, parsed: one object per line that is valid JSON. */
function logLines() {
  return written
    .join('')
    .split('\n')
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch (_err) {
        return null;
      }
    })
    .filter((entry) => entry && typeof entry === 'object');
}

describe('US-CICD-04 Find out what happened from the logs', () => {
  test('Scenario 4.1: one JSON log line per request, with the required fields', async () => {
    await request(app).get('/health');
    const lines = logLines().filter((entry) => entry.path === '/health');

    expect(lines).toHaveLength(1);
    const entry = lines[0];
    expect(entry.timestamp).toBeDefined();
    expect(entry.level).toBeDefined();
    expect(entry.method).toBe('GET');
    expect(entry.status).toBe(200);
    expect(typeof entry.durationMs).toBe('number');
    expect(entry.requestId).toBeDefined();
  });

  test('Scenario 4.2: the request id is returned in X-Request-Id and matches the log line', async () => {
    const res = await request(app).get('/health');
    const requestId = res.headers['x-request-id'];

    expect(requestId).toBeDefined();
    const lines = logLines().filter((entry) => entry.requestId === requestId);
    expect(lines).toHaveLength(1);
  });

  test('Scenario 4.3: no password and no QR token in the logs (D-CICD-5)', async () => {
    const qrToken = makeValidToken(101);
    await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.housekeepingA.username, password: ACCOUNTS.housekeepingA.password });
    await request(app).get(`/g/${qrToken}/resolve`);

    // Both requests must have been logged; otherwise "nothing leaked" would be
    // true only because nothing was written.
    expect(logLines().length).toBeGreaterThanOrEqual(2);

    const output = written.join('');
    expect(output).not.toContain(ACCOUNTS.housekeepingA.password);
    expect(output).not.toContain(qrToken);
  });
});
