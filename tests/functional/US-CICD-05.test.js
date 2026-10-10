'use strict';

/**
 * US-CICD-05 — Keep staging and production apart (cicd-deployment.md)
 *
 * Configuration comes from the environment, and the pipeline scans for
 * committed secrets.
 *
 * Scenario 5.1 needs two deployed environments and is recorded as todo.
 *
 * FAIL-BY-DESIGN: the stub starts without any configuration, and no workflow
 * file exists yet.
 */

const { createApp } = require('../../src/app');
const { workflowFiles, workflowText } = require('../support/workflows');

const REQUIRED_SETTINGS = ['QR_SECRET', 'JWT_SECRET', 'DATABASE_URL'];

describe('US-CICD-05 Keep staging and production apart', () => {
  test.todo('Scenario 5.1: a request created on staging does not exist on production — verified on the deployed environments');

  describe('Scenario 5.2: production mode without configuration', () => {
    const saved = {};

    beforeEach(() => {
      for (const name of ['NODE_ENV', ...REQUIRED_SETTINGS]) {
        saved[name] = process.env[name];
      }
      process.env.NODE_ENV = 'production';
      for (const name of REQUIRED_SETTINGS) {
        delete process.env[name];
      }
    });

    afterEach(() => {
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    });

    test('the application refuses to start and names the missing setting', () => {
      expect(() => createApp()).toThrow(/QR_SECRET|JWT_SECRET|DATABASE_URL/);
    });
  });

  test('Scenario 5.3: the pipeline runs a secret scan', () => {
    expect(workflowFiles().length).toBeGreaterThan(0);

    expect(workflowText()).toMatch(/gitleaks|secret[-_ ]?scan/i);
  });
});
