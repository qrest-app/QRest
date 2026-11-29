/**
 * Pure triage logic (WBS 5.7) — no NestJS, no database, no network.
 *
 * These functions are the testable core: the keyword fallback classifier, the
 * model-answer validator, the least-busy assignee pick, and the top-level
 * `suggest`. They are compiled to apps/api/dist and re-exported by the repo-root
 * adapter src/triage.js, which the unit tests (US-AI-01/03/04/05) load. Keep the
 * exported signatures stable — the tests depend on them.
 *
 * TriageService (triage.service.ts) wraps these with the real LLM call and
 * Prisma reads; nothing here talks to I/O, so it stays deterministic.
 */

import type { Priority, Suggestion, TriageSource } from './suggestion';

const PRIORITIES: Priority[] = ['LOW', 'NORMAL', 'HIGH'];

/** A staff member as the assignee pick sees it (shape used by US-AI-03). */
export interface StaffLoad {
  username: string;
  department: string;
  active: boolean;
  openRequests: number;
}

/** A sync provider the unit test injects to capture the model payload (US-AI-05). */
export interface SyncProvider {
  complete(payload: { description: string; categories: string[] }): string;
}

export interface SuggestInput {
  description: string;
  categories: string[];
  /** Optional sync provider (test spy / simple adapter). */
  provider?: SyncProvider;
  /** Optional staff list to also suggest an assignee from. */
  staff?: StaffLoad[];
  /** Department to pick the assignee in (defaults to the suggested category). */
  department?: string | null;
}

// --- keyword tables ---------------------------------------------------------
// Lower-cased substrings. English and Turkish share one table; matching is on
// the lower-cased description, so Turkish words are listed in lower case.

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  technical: [
    'flood', 'flooding', 'leak', 'leaking', 'leaks', 'drip', 'tap', 'faucet',
    'sink', 'drain', 'clog', 'blocked', 'pipe', 'plumb', 'toilet', 'shower',
    'electric', 'socket', 'outlet', 'spark', 'light', 'lamp', 'bulb',
    'power', 'heater', 'heating', 'radiator', 'air condition', 'ac ', 'broken',
    'not working', "doesn't work", 'does not work',
    // turkish
    'su bastı', 'su basmas', 'su kaç', 'sızın', 'sızıntı', 'tesisat', 'lavabo',
    'musluk', 'tıkan', 'tuvalet', 'duş', 'elektrik', 'priz', 'ampul', 'ışık',
    'lamba', 'kıvılcım', 'ısıtıcı', 'kalorifer', 'klima', 'arıza', 'bozuk',
    'çalışmıyor',
  ],
  roomService: [
    'breakfast', 'dinner', 'lunch', 'meal', 'food', 'order', 'coffee', 'tea',
    'water', 'drink', 'menu', 'snack', 'sandwich', 'bottle', 'restaurant',
    // turkish
    'kahvaltı', 'yemek', 'akşam yemeği', 'öğle yemeği', 'sipariş', 'kahve',
    'çay', 'içecek', 'oda servisi', 'su iste', 'menü', 'atıştır',
  ],
  housekeeping: [
    'towel', 'towels', 'clean', 'cleaning', 'sheet', 'sheets', 'linen', 'bed',
    'pillow', 'blanket', 'soap', 'shampoo', 'toiletr', 'trash', 'garbage',
    'vacuum', 'tidy', 'make up the room', 'amenit',
    // turkish
    'havlu', 'temizl', 'çarşaf', 'yatak', 'yastık', 'battaniye', 'sabun',
    'şampuan', 'çöp', 'oda temizl', 'düzenle',
  ],
};

// Match order: an emergency-leaning category first, so "the bathroom is
// flooding" is technical rather than housekeeping.
const CATEGORY_ORDER = ['technical', 'roomService', 'housekeeping'];

// HIGH only when damage or harm would follow if it waits (CLAUDE.md, Groq
// decision). 'not working' / 'çalışmıyor' were removed on purpose: with them
// every "X is not working" became HIGH (6 false HIGH per language), but the eval
// set labels those NORMAL. The model prompt carries the same priority rule, and
// this list is the safety net (HIGH if the model OR a rule says HIGH).
const HIGH_KEYWORDS = [
  'flood', 'flooding', 'burst', 'overflow', 'fire', 'smoke', 'spark', 'gas',
  'electric shock', 'no power', 'urgent', 'emergency',
  // turkish
  'su bastı', 'su basmas', 'yangın', 'duman', 'kıvılcım', 'patla', 'acil',
  'elektrik yok',
];

// The active category names come from the database (Category.nameEN), which has
// held "Technical", "Room service" and "Housekeeping" since #64, while
// CATEGORY_ORDER and CATEGORY_KEYWORDS are keyed by the lower-case code
// ('roomService'). Match a code to a real name by letters only
// ('Room service' <-> 'roomService') and return the real name, so the keyword
// fallback (US-AI-04) sets the category the request and the model path use.
const letters = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');

function matchCategory(text: string, categories: string[]): string | null {
  for (const cat of CATEGORY_ORDER) {
    const name = categories.find((c) => letters(c) === letters(cat));
    if (!name) continue;
    const words = CATEGORY_KEYWORDS[cat] || [];
    if (words.some((w) => text.includes(w))) return name;
  }
  return null;
}

function isHighPriority(text: string): boolean {
  return HIGH_KEYWORDS.some((w) => text.includes(w));
}

// --- public: classifyByRules ------------------------------------------------

/**
 * Keyword fallback (US-AI-04). Returns a category when a keyword matches and a
 * priority (HIGH on an emergency word, otherwise NORMAL). When nothing matches,
 * category is null, priority NORMAL, source NONE.
 */
export function classifyByRules(
  description: string,
  categories: string[],
): { category: string | null; priority: Priority; source: Extract<TriageSource, 'RULES' | 'NONE'> } {
  const text = (description || '').toLowerCase();
  const category = matchCategory(text, categories);
  if (!category) {
    return { category: null, priority: 'NORMAL', source: 'NONE' };
  }
  return { category, priority: isHighPriority(text) ? 'HIGH' : 'NORMAL', source: 'RULES' };
}

// --- public: parseModelAnswer ----------------------------------------------

/**
 * Validate and normalise a raw model answer (US-AI-01 scenario 1.4). Returns
 * null when the answer is not usable: not JSON, not an object, an unknown
 * category, or a priority outside LOW/NORMAL/HIGH.
 */
export function parseModelAnswer(
  rawModelAnswer: string,
  categories: string[],
): { category: string | null; priority: Priority } | null {
  let obj: unknown;
  try {
    obj = JSON.parse(rawModelAnswer);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object') return null;

  const record = obj as Record<string, unknown>;
  const category = record.category;
  const priority = record.priority;

  if (typeof priority !== 'string' || !PRIORITIES.includes(priority as Priority)) {
    return null;
  }
  if (category !== null && category !== undefined) {
    if (typeof category !== 'string' || !categories.includes(category)) {
      return null;
    }
  }
  return {
    category: (category as string | null | undefined) ?? null,
    priority: priority as Priority,
  };
}

// --- public: assignee -------------------------------------------------------

/**
 * Pure pick: the least-busy member of an ALREADY-ELIGIBLE list (same
 * department, active). Ties keep the first seen. Empty -> null. The service's
 * `suggestAssignee(departmentId)` reads the eligible staff from Prisma and
 * calls this.
 */
export function pickAssignee(staff: StaffLoad[]): string | null {
  let best: StaffLoad | null = null;
  for (const s of staff || []) {
    if (best === null || (s.openRequests ?? 0) < (best.openRequests ?? 0)) {
      best = s;
    }
  }
  return best ? best.username : null;
}

/**
 * Filter a mixed staff list to the department's active members, then pick the
 * least busy (US-AI-03). Never returns someone from another department.
 */
export function suggestAssignee(department: string, staff: StaffLoad[]): string | null {
  const eligible = (staff || []).filter((s) => s.department === department && s.active);
  return pickAssignee(eligible);
}

// --- public: suggest --------------------------------------------------------

/**
 * Top-level suggestion used by the unit tests. With a sync `provider` the model
 * is asked first, sending ONLY the description and category names (US-AI-05);
 * an unusable answer falls back to the keyword rules (US-AI-04). Without a
 * provider the rules run directly. An assignee is suggested only when a staff
 * list is supplied, and the request is never assigned here (D-3).
 */
export function suggest(input: SuggestInput): Suggestion {
  const { description, categories, provider, staff, department } = input || ({} as SuggestInput);

  let category: string | null;
  let priority: Priority;
  let source: TriageSource;

  if (provider && typeof provider.complete === 'function') {
    // Minimal payload: description + category names only. No room, photo or id.
    const raw = provider.complete({ description, categories });
    const parsed = parseModelAnswer(raw, categories);
    if (parsed) {
      category = parsed.category;
      priority = parsed.priority;
      source = 'LLM';
      // Safety net (decision item 3): HIGH if the model OR the rules say HIGH.
      // The model can under-rate an emergency, so a HIGH keyword still forces
      // HIGH; the model's category and source are kept.
      const byRules = classifyByRules(description, categories);
      if (byRules.priority === 'HIGH') priority = 'HIGH';
    } else {
      const byRules = classifyByRules(description, categories);
      category = byRules.category;
      priority = byRules.priority;
      source = byRules.source;
    }
  } else {
    const byRules = classifyByRules(description, categories);
    category = byRules.category;
    priority = byRules.priority;
    source = byRules.source;
  }

  const dept = department ?? category;
  const assignee = staff && dept ? suggestAssignee(dept, staff) : null;

  return { category, priority, assignee, source };
}
