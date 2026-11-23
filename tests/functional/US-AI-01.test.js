'use strict';

/**
 * US-AI-01 — Suggest a category and a priority (ai-triage.md)
 *
 * "Flooding" (EN and TR) -> technical, HIGH. A towel request -> housekeeping,
 * LOW/NORMAL. An unusable model answer -> discarded, fallback used (US-AI-04).
 *
 * Tested at the unit level against src/triage.js (suggest / parseModelAnswer),
 * which are stubs returning undefined -> every assertion fails by design.
 */

const triage = require('../../src/triage');

const CATEGORIES = ['housekeeping', 'technical', 'roomService'];

describe('US-AI-01 Suggest a category and a priority', () => {
  test('Scenario 1.1: "The bathroom is flooding" -> technical, HIGH', () => {
    const s = triage.suggest({ description: 'The bathroom is flooding', categories: CATEGORIES });
    expect(s).toBeDefined();
    expect(s.category).toBe('technical');
    expect(s.priority).toBe('HIGH');
  });

  test('Scenario 1.2: "Banyoyu su bastı" -> technical, HIGH', () => {
    const s = triage.suggest({ description: 'Banyoyu su bastı', categories: CATEGORIES });
    expect(s).toBeDefined();
    expect(s.category).toBe('technical');
    expect(s.priority).toBe('HIGH');
  });

  test('Scenario 1.3: "Could I have two extra towels" -> housekeeping, LOW or NORMAL', () => {
    const s = triage.suggest({ description: 'Could I have two extra towels', categories: CATEGORIES });
    expect(s).toBeDefined();
    expect(s.category).toBe('housekeeping');
    expect(['LOW', 'NORMAL']).toContain(s.priority);
  });

  test('Scenario 1.4: an unusable model answer is discarded (returns null)', () => {
    const notJson = triage.parseModelAnswer('this is not json', CATEGORIES);
    expect(notJson).toBeNull();

    const unknownCategory = triage.parseModelAnswer(
      JSON.stringify({ category: 'spaceship', priority: 'HIGH' }),
      CATEGORIES
    );
    expect(unknownCategory).toBeNull();
  });

  test('Scenario 1.5: the keyword safety net raises a model NORMAL to HIGH (D-AI-4)', () => {
    // The model under-rates an emergency (priority varies even at temperature 0).
    // Decision item 3: HIGH if the model OR the rules say HIGH. The description
    // has the HIGH keyword "flooding", so the rules force HIGH; the model's
    // category and source: 'LLM' are kept.
    const provider = {
      complete: () => JSON.stringify({ category: 'technical', priority: 'NORMAL' }),
    };
    const s = triage.suggest({
      description: 'water is coming through the ceiling, it is flooding',
      categories: CATEGORIES,
      provider,
    });
    expect(s).toBeDefined();
    expect(s.category).toBe('technical');
    expect(s.priority).toBe('HIGH');
    expect(s.source).toBe('LLM');
  });
});
