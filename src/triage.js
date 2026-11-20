'use strict';

/**
 * AI triage — repo-root adapter (WBS 5.7).
 *
 * Like src/app.js, this is a thin CommonJS shim over the real implementation in
 * apps/api. The triage *logic* is pure (no NestJS, no DB, no network) and lives
 * in apps/api/src/triage/triage.logic.ts; it is compiled to
 * apps/api/dist/triage/triage.logic.js by `pnpm --filter @qrest/api build`
 * (the root `pretest` script). The unit tests (US-AI-01/03/04/05) load THIS
 * file and call the functions below, so the signatures must stay stable:
 *
 *   suggest({ description, categories, provider?, staff?, department? })
 *   classifyByRules(description, categories)
 *   suggestAssignee(department, staff)
 *   parseModelAnswer(rawModelAnswer, categories)
 *
 * The NestJS TriageService wraps the same logic with the live Gemini call and
 * Prisma reads; nothing here touches I/O.
 */

const logic = require('../apps/api/dist/triage/triage.logic');

module.exports = {
  suggest: logic.suggest,
  classifyByRules: logic.classifyByRules,
  suggestAssignee: logic.suggestAssignee,
  parseModelAnswer: logic.parseModelAnswer,
};
