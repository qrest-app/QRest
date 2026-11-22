'use strict';

/**
 * Decides the result of the test job (D-CICD-1, US-CICD-01 scenarios 1.2 to 1.4).
 *
 * Input: the JSON file that `jest --json --outputFile=<file>` writes.
 * The list of tests that fail by design is ci/expected-failures.json; each entry
 * is "<file under tests/> | <full test name>".
 *
 * The job fails when
 *   1. a test fails that is not on the list (a regression, scenario 1.2),
 *   2. a test on the list passes (scenario 1.4: remove it from the list in the
 *      same pull request, so it can never fail again unnoticed),
 *   3. a test file cannot run at all (a syntax or import error is never "by design").
 *
 * Usage:   node ci/check-expected-failures.js jest-results.json
 * Update:  node ci/check-expected-failures.js jest-results.json --write
 *          (rewrites the list from the current failures; review the diff)
 */

const fs = require('fs');
const path = require('path');

const LIST = path.join(__dirname, 'expected-failures.json');
const [resultsFile, flag] = process.argv.slice(2);

if (!resultsFile) {
  console.error('usage: node ci/check-expected-failures.js <jest-results.json> [--write]');
  process.exit(2);
}

const results = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
const failing = new Set();
const passing = new Set();
const brokenFiles = [];

for (const file of results.testResults) {
  const rel = path.relative(path.join(__dirname, '..', 'tests'), file.name);
  if (file.assertionResults.length === 0 && file.status === 'failed') {
    brokenFiles.push(`${rel}: ${String(file.message).split('\n')[0]}`);
  }
  for (const t of file.assertionResults) {
    const id = `${rel} | ${t.fullName}`;
    if (t.status === 'failed') failing.add(id);
    if (t.status === 'passed') passing.add(id);
  }
}

if (flag === '--write') {
  fs.writeFileSync(LIST, `${JSON.stringify([...failing].sort(), null, 2)}\n`);
  console.log(`Wrote ${failing.size} expected failures to ci/expected-failures.json`);
  process.exit(0);
}

const expected = new Set(JSON.parse(fs.readFileSync(LIST, 'utf8')));
const unexpected = [...failing].filter((id) => !expected.has(id));
const nowPassing = [...expected].filter((id) => passing.has(id));

for (const f of brokenFiles) console.error(`Test file could not run: ${f}`);
for (const id of unexpected) console.error(`Unexpected failure: ${id}`);
for (const id of nowPassing) console.error(`Passes now, remove it from ci/expected-failures.json: ${id}`);

console.log(
  `passed ${passing.size}, failed ${failing.size} (expected ${failing.size - unexpected.length}), ` +
    `still on the list ${expected.size}`,
);
process.exit(brokenFiles.length || unexpected.length || nowPassing.length ? 1 : 0);
