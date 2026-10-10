'use strict';

/**
 * US-CICD-01 — Run the tests on every change (cicd-deployment.md)
 *
 * The pipeline runs the test suite on every pull request to main.
 *
 * Scenario 1.1 is checked on the workflow files. Scenarios 1.2 to 1.4 describe
 * how a pipeline run reacts to test results; they can only be observed on a
 * real run, so they are recorded as todo.
 *
 * FAIL-BY-DESIGN: no workflow file exists yet.
 */

const { workflowFiles, workflowText } = require('../support/workflows');

describe('US-CICD-01 Run the tests on every change', () => {
  test('Scenario 1.1: a workflow runs the test suite on pull requests to main', () => {
    // Assert the files exist first, so a missing pipeline fails as an assertion.
    expect(workflowFiles().length).toBeGreaterThan(0);

    const text = workflowText();
    expect(text).toMatch(/pull_request/);
    expect(text).toMatch(/npm (ci|install)/);
    expect(text).toMatch(/npm (run )?test/);
  });

  test.todo('Scenario 1.2: a failing test that is not on the expected-failure list fails the pipeline — verified on a pipeline run');
  test.todo('Scenario 1.3: a failing test on the expected-failure list does not fail the pipeline (D-CICD-1) — verified on a pipeline run');
  test.todo('Scenario 1.4: a passing test on the expected-failure list fails the pipeline (D-CICD-1) — verified on a pipeline run');
});
