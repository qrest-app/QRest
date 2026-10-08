'use strict';

/**
 * US-A11Y-04 — Read the screen in real conditions (i18n-accessibility.md)
 *
 * Contrast >= 4.5:1 (normal) / 3:1 (large); meaning never by colour alone;
 * no sideways scroll at 320px or 200% zoom; touch targets >= 44x44px. Measured
 * on rendered pages — owned by axe-core (contrast) and Playwright (viewport,
 * zoom, target size).
 */

describe('US-A11Y-04 Read the screen in real conditions (frontend)', () => {
  test.todo('Scenario 4.1: text/background contrast meets 4.5:1 (normal) and 3:1 (large) — axe-core');
  test.todo('Scenario 4.2: priority and status are shown as text, not colour alone — RTL / axe-core');
  test.todo('Scenario 4.3: no horizontal scroll at 320px width or 200% zoom — Playwright');
  test.todo('Scenario 4.4: touch targets are at least 44x44px — Playwright');
});
