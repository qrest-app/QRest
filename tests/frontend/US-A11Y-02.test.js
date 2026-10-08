'use strict';

/**
 * US-A11Y-02 — Use the interface without a mouse or without sight (i18n-accessibility.md)
 *
 * Keyboard-only completion with a visible focus marker; status changes and
 * errors announced to a screen reader with focus management. Interaction and
 * assistive-tech behaviours — owned by Playwright (keyboard) and manual screen
 * reader checks (the spec requires these be checked by hand too, D-A11Y-2).
 */

describe('US-A11Y-02 Use the interface without a mouse or without sight (frontend)', () => {
  test.todo('Scenario 2.1: the whole request flow is completable by keyboard with a visible focus ring — Playwright');
  test.todo('Scenario 2.2: a status change is announced to a screen reader without moving focus — manual + aria-live check');
  test.todo('Scenario 2.3: a form error is announced and focus moves to the field — Playwright + manual');
});
