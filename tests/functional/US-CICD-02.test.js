'use strict';

/**
 * US-CICD-02 — Deploy without manual steps (cicd-deployment.md)
 *
 * A merge to main deploys to staging after the tests pass; a version tag
 * deploys to production (D-CICD-2).
 *
 * Scenarios 2.1 to 2.3 are checked on the workflow files. Scenario 2.4 needs a
 * real deployment and is recorded as todo.
 *
 * FAIL-BY-DESIGN: no workflow file exists yet.
 */

const { workflowFiles, workflowText } = require('../support/workflows');

describe('US-CICD-02 Deploy without manual steps', () => {
  test('Scenario 2.1: a push to main triggers a deployment to staging', () => {
    expect(workflowFiles().length).toBeGreaterThan(0);

    const text = workflowText();
    expect(text).toMatch(/push:/);
    expect(text).toMatch(/branches:\s*(\[\s*['"]?main['"]?\s*\]|\n\s*-\s*['"]?main['"]?)/);
    expect(text).toMatch(/staging/i);
  });

  test('Scenario 2.2: the deployment job depends on the test job', () => {
    expect(workflowFiles().length).toBeGreaterThan(0);

    // "needs:" makes GitHub Actions skip the deployment when the tests fail.
    expect(workflowText()).toMatch(/needs:/);
  });

  test('Scenario 2.3: a version tag triggers a deployment to production (D-CICD-2)', () => {
    expect(workflowFiles().length).toBeGreaterThan(0);

    const text = workflowText();
    expect(text).toMatch(/tags:/);
    expect(text).toMatch(/['"]?v\*/);
    expect(text).toMatch(/production/i);
  });

  test.todo('Scenario 2.4: a version that is not healthy within 60s does not replace the previous one (D-CICD-3) — verified on a real deployment');
});
