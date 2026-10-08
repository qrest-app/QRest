'use strict';

/**
 * Helpers for the CI/CD stories (docs/requirements/cicd-deployment.md).
 *
 * The pipeline is defined by GitHub Actions workflow files. These helpers read
 * them as text, so the tests can assert what the pipeline is configured to do
 * without adding a YAML parser to the project.
 */

const fs = require('fs');
const path = require('path');

const WORKFLOW_DIR = path.join(__dirname, '..', '..', '.github', 'workflows');

/** Names of the workflow files. Empty when the directory does not exist. */
function workflowFiles() {
  if (!fs.existsSync(WORKFLOW_DIR)) return [];
  return fs.readdirSync(WORKFLOW_DIR).filter((f) => /\.ya?ml$/.test(f));
}

/** Content of all workflow files joined together. Empty string when there are none. */
function workflowText() {
  return workflowFiles()
    .map((f) => fs.readFileSync(path.join(WORKFLOW_DIR, f), 'utf8'))
    .join('\n');
}

module.exports = { WORKFLOW_DIR, workflowFiles, workflowText };
