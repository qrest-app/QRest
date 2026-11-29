#!/usr/bin/env node
/**
 * Builds the requirements traceability matrix (D1, D7; Issue #15) from two sources:
 *   - the user stories and their scenarios in docs/requirements/*.md
 *     ("### US-XXX-NN. Title" and "* **Scenario n.m: title**");
 *   - a Jest JSON result (pnpm test --json --outputFile=jest-results.json).
 *
 * A test belongs to a story when its describe or test title names the story id
 * (US-XXX-NN), and to a scenario when it also names the scenario number
 * ("Scenario 4.2", "s4.2" or "US-LC-10 10.2"; a suffix such as 4.1b counts for 4.1).
 *
 * Output: Markdown on stdout, so the matrix can be rebuilt and compared at any time:
 *   node ci/traceability-matrix.js jest-results.json > docs/tests/coverage/traceability-matrix.md
 *
 * Counting rules (stated again in the output):
 *   - a scenario is "covered" when at least one test for it passed;
 *   - "todo" means the scenario has only test.todo entries (written, not automated);
 *   - "no test" means no test names the scenario.
 *
 * Kind of each test file (column "Kind"), read from what the file loads, so it is
 * checked, not claimed (Yeşim's review of #62):
 *   - unit: loads only pure code (src/triage, apps/api/dist/...), no HTTP app and no
 *     database fixtures;
 *   - integration: loads the HTTP app (src/app) or the database fixtures (tests/support);
 *   - unit + integration: loads both (for example US-AI-04: 4.1-4.2 call the pure
 *     functions, 4.3 drives the API).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const resultsFile = process.argv[2];
if (!resultsFile) {
  console.error('usage: node ci/traceability-matrix.js <jest-results.json>');
  process.exit(2);
}

const root = path.resolve(__dirname, '..');
const reqDir = path.join(root, 'docs', 'requirements');

// 1. Stories and scenarios from the requirement documents.
const stories = new Map(); // id -> { id, title, file, scenarios: Map(num -> title) }
for (const file of fs.readdirSync(reqDir).filter((f) => f.endsWith('.md')).sort()) {
  let current = null;
  for (const line of fs.readFileSync(path.join(reqDir, file), 'utf8').split('\n')) {
    const story = line.match(/^###\s+(US-[A-Z0-9]+-\d+)\.?\s+(.*)$/);
    if (story) {
      current = { id: story[1], title: story[2].trim(), file, scenarios: new Map() };
      stories.set(current.id, current);
      continue;
    }
    const scenario = line.match(/^\*\s+\*\*Scenario\s+(\d+\.\d+)[a-z]?:\s*([^*]+)\*\*/);
    if (scenario && current) current.scenarios.set(scenario[1], scenario[2].trim());
  }
}

// Kind of a test file, from its require() calls (see the header).
const kindCache = new Map();
function kindOf(file) {
  if (kindCache.has(file)) return kindCache.get(file);
  let src = '';
  try {
    src = fs.readFileSync(path.join(root, file), 'utf8');
  } catch {
    src = '';
  }
  const loads = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  const pure = loads.some((m) => /(^|\/)src\/triage$|apps\/api\/dist\//.test(m));
  const app = loads.some((m) => /(^|\/)src\/app$|(^|\/)support\//.test(m));
  const kind = pure && app ? 'unit + integration' : pure ? 'unit' : 'integration';
  kindCache.set(file, kind);
  return kind;
}
const kindsOf = (files) => [...new Set(files.map(kindOf))].sort().join(', ') || '—';

// 2. Test results, attached to story and scenario.
const results = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
const byStory = new Map(); // id -> [{ file, title, status, scenario }]
let testsTotal = 0;
let testsLinked = 0;
const testsByKind = {}; // automated tests (passed or failed) per kind of file
for (const suite of results.testResults) {
  const file = path.relative(root, suite.name).replace(/\\/g, '/');
  for (const a of suite.assertionResults) {
    testsTotal += 1;
    if (a.status === 'passed' || a.status === 'failed') testsByKind[kindOf(file)] = (testsByKind[kindOf(file)] || 0) + 1;
    const text = [...a.ancestorTitles, a.title].join(' > ');
    const ids = [...new Set(text.match(/US-[A-Z0-9]+-\d+/g) || [])];
    if (ids.length === 0) continue;
    testsLinked += 1;
    for (const id of ids) {
      const after = text.slice(text.indexOf(id));
      const num =
        (text.match(/Scenario\s+(\d+\.\d+)/) || [])[1] ||
        (after.match(/^US-[A-Z0-9]+-\d+\s+s(\d+\.\d+)/) || [])[1] ||
        (after.match(/^US-[A-Z0-9]+-\d+[,:]?\s+(\d+\.\d+)/) || [])[1] ||
        null;
      if (!byStory.has(id)) byStory.set(id, []);
      byStory.get(id).push({ file, title: a.title, status: a.status, scenario: num });
    }
  }
}

// 3. Status per scenario and per story.
const statusOf = (tests) => {
  if (tests.some((t) => t.status === 'passed')) return 'covered';
  if (tests.some((t) => t.status === 'failed')) return 'failing';
  if (tests.some((t) => t.status === 'todo' || t.status === 'pending')) return 'todo';
  return 'no test';
};
const esc = (s) => String(s).replace(/\|/g, '\\|');

let scenTotal = 0;
const scenCount = { covered: 0, failing: 0, todo: 0, 'no test': 0 };
const storyCount = { full: 0, partial: 0, none: 0 };
const rows = [];
const perArea = new Map();

for (const story of [...stories.values()].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))) {
  const tests = byStory.get(story.id) || [];
  const area = story.id.split('-')[1];
  if (!perArea.has(area)) perArea.set(area, { scen: 0, covered: 0 });
  let coveredHere = 0;
  for (const [num, title] of story.scenarios) {
    const own = tests.filter((t) => t.scenario === num);
    const status = statusOf(own);
    scenTotal += 1;
    scenCount[status] += 1;
    perArea.get(area).scen += 1;
    if (status === 'covered') {
      coveredHere += 1;
      perArea.get(area).covered += 1;
    }
    const ownFiles = [...new Set(own.map((t) => t.file))];
    const where = ownFiles.join('<br>') || '—';
    rows.push(`| ${story.id} | ${num} ${esc(title)} | ${where} | ${ownFiles.length ? kindsOf(ownFiles) : '—'} | ${status} |`);
  }
  // Tests that name the story but no scenario number (for example the non-functional suites).
  const general = tests.filter((t) => !t.scenario || !story.scenarios.has(t.scenario));
  if (general.length) {
    const generalFiles = [...new Set(general.map((t) => t.file))];
    rows.push(`| ${story.id} | (story level) | ${generalFiles.join('<br>')} | ${kindsOf(generalFiles)} | ${statusOf(general)} |`);
  }
  const n = story.scenarios.size;
  if (n > 0 && coveredHere === n) storyCount.full += 1;
  else if (coveredHere > 0 || general.some((t) => t.status === 'passed')) storyCount.partial += 1;
  else storyCount.none += 1;
}

const pct = (a, b) => (b === 0 ? '—' : `${((100 * a) / b).toFixed(1)}%`);
const runDate = new Date(results.startTime).toISOString().slice(0, 10);

const out = [];
out.push('# Requirements traceability matrix');
out.push('');
out.push('Generated by `node ci/traceability-matrix.js jest-results.json` from `docs/requirements/*.md` and a full run of the test suite');
out.push(`(${runDate}: ${results.numTotalTests} tests, ${results.numPassedTests} passed, ${results.numFailedTests} failed, ${results.numTodoTests} todo).`);
out.push('Do not edit by hand; run the command again after a change.');
out.push('');
out.push('## Requirements coverage');
out.push('');
out.push('| Measure | Value |');
out.push('|---|---|');
out.push(`| User stories | ${stories.size} |`);
out.push(`| Stories with every scenario covered by a passing test | ${storyCount.full} (${pct(storyCount.full, stories.size)}) |`);
out.push(`| Stories with at least one passing test | ${storyCount.full + storyCount.partial} (${pct(storyCount.full + storyCount.partial, stories.size)}) |`);
out.push(`| Scenarios (acceptance criteria) | ${scenTotal} |`);
out.push(`| Scenarios covered by a passing test | ${scenCount.covered} (${pct(scenCount.covered, scenTotal)}) |`);
out.push(`| Scenarios with a failing test | ${scenCount.failing} |`);
out.push(`| Scenarios written as \`test.todo\` only | ${scenCount.todo} |`);
out.push(`| Scenarios with no test | ${scenCount['no test']} |`);
for (const kind of ['unit', 'unit + integration', 'integration']) {
  out.push(`| Automated tests in files of kind "${kind}" | ${testsByKind[kind] || 0} |`);
}
out.push(`| Tests that name a user story | ${testsLinked} of ${testsTotal} |`);
out.push('');
out.push('Coverage per area (scenarios covered by a passing test):');
out.push('');
out.push('| Area | Scenarios | Covered | Coverage |');
out.push('|---|---|---|---|');
for (const [area, v] of [...perArea.entries()].sort()) {
  out.push(`| US-${area} | ${v.scen} | ${v.covered} | ${pct(v.covered, v.scen)} |`);
}
out.push('');
out.push('Status: **covered** = at least one passing test; **todo** = only `test.todo` (the check is described, not automated; the reason is in the test file and in the Software Testing Report); **failing** = a test fails; **no test** = no test names the scenario.');
out.push('');
out.push('## Matrix');
out.push('');
out.push('**Kind** = what the test file loads (read from its `require` calls): **unit** = only pure code, no HTTP app and no database; **integration** = the HTTP app or the database fixtures; **unit + integration** = both.');
out.push('');
out.push('| Story | Scenario | Test file | Kind | Status |');
out.push('|---|---|---|---|---|');
out.push(...rows);
out.push('');
process.stdout.write(out.join('\n'));
