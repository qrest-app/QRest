'use strict';

/**
 * AI triage — STUB. See ai-triage.md (US-AI-01..06).
 *
 * NOT IMPLEMENTED. Every function returns `undefined`. Unit tests in
 * tests/functional/US-AI-*.test.js assert the real contract (category/priority
 * suggestion, RULES fallback, assignee by workload, minimal data sent to the
 * provider). Against these stubs those assertions FAIL by design.
 *
 * Real implementation replaces the bodies; the signatures below are the contract
 * the tests rely on, so keep them stable.
 */

/**
 * Produce a triage suggestion for a guest description.
 * @param {object} input
 * @param {string} input.description   free-text guest description
 * @param {string[]} input.categories  active category names
 * @param {object[]} [input.staff]     staff with department + open-request counts
 * @returns {{category:string|null, priority:'LOW'|'NORMAL'|'HIGH', assignee:string|null, source:'LLM'|'RULES'|'NONE'}}
 */
function suggest(input) {
  return undefined; // STUB
}

/**
 * Keyword fallback classifier (US-AI-04). Used when the LLM is unavailable,
 * over quota, or slower than 3s.
 * @param {string} description
 * @param {string[]} categories
 * @returns {{category:string|null, priority:'LOW'|'NORMAL'|'HIGH', source:'RULES'|'NONE'}}
 */
function classifyByRules(description, categories) {
  return undefined; // STUB
}

/**
 * Suggest the least-busy active staff member in the request's department (US-AI-03).
 * @param {string} department
 * @param {object[]} staff  [{ username, department, active, openRequests }]
 * @returns {string|null} username or null when nobody is available
 */
function suggestAssignee(department, staff) {
  return undefined; // STUB
}

/**
 * Validate and normalise a raw model answer (US-AI-01 scenario 1.4).
 * Returns null when the answer is not usable (bad JSON, unknown category/priority).
 * @param {string} rawModelAnswer
 * @param {string[]} categories
 * @returns {object|null}
 */
function parseModelAnswer(rawModelAnswer, categories) {
  return undefined; // STUB
}

module.exports = { suggest, classifyByRules, suggestAssignee, parseModelAnswer };
