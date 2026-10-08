'use strict';

/**
 * US-I18N-01 — Use the interface in my language (i18n-accessibility.md)
 *
 * Language selection and persistence are browser behaviours (navigator.language,
 * localStorage, re-render). They are owned by frontend tests — Playwright for
 * the end-to-end flow, Vitest + React Testing Library for the switch logic.
 * Listed here as todo so every scenario is accounted for in the test inventory.
 */

describe('US-I18N-01 Use the interface in my language (frontend)', () => {
  test.todo('Scenario 1.1: a Turkish-language browser opens the interface in Turkish — Playwright');
  test.todo('Scenario 1.2: any other browser language opens the interface in English — Playwright');
  test.todo('Scenario 1.3: switching language keeps the half-filled form contents — Vitest + RTL');
  test.todo('Scenario 1.4: the language choice is remembered on the next visit (localStorage) — Playwright');
});
