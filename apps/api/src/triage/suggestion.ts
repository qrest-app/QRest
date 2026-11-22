/**
 * Triage types shared across the module and imported by other modules
 * (RequestsModule stores a Suggestion's fields on a new request — WBS 5.3).
 *
 * Defined on its own and pushed first so dependents can import it while the
 * rest of WBS 5.7 is still being built. See docs/design/class/backend-services.puml
 * and ai-triage.md (US-AI-01..06).
 */

/** Request priority (ai-triage.md). */
export type Priority = 'LOW' | 'NORMAL' | 'HIGH';

/**
 * Where a suggestion came from:
 *   LLM   — the model answered and its answer was usable
 *   RULES — the keyword fallback produced a category (US-AI-04)
 *   NONE  — nothing matched; category is null, priority NORMAL
 */
export type TriageSource = 'LLM' | 'RULES' | 'NONE';

/**
 * A triage suggestion for one request. The suggestion is advisory only: the
 * request is NEVER auto-assigned (D-3). `assignee` is a *suggested* username (or
 * null); whether to act on it is a human decision.
 */
export interface Suggestion {
  /** Suggested category (English name), or null when nothing matched. */
  category: string | null;
  /** Suggested priority; NORMAL when nothing indicates otherwise. */
  priority: Priority;
  /** Suggested least-busy staff member (username), or null. Never applied. */
  assignee: string | null;
  /** Provenance of the suggestion. */
  source: TriageSource;
}
