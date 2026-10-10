'use strict';

/**
 * US-I18N-02 — Nothing is left untranslated (i18n-accessibility.md)
 *
 * Scenario 2.1 (the TR and EN message files have the same keys and no empty
 * value) is a pure file comparison — a REAL runnable Jest test, no browser.
 * It fails now because the locale files do not exist yet; it goes green when the
 * frontend adds them with matching keys. Scenarios 2.2 and 2.3 are rendering
 * behaviours owned by frontend tests.
 */

const fs = require('fs');
const path = require('path');

// Expected locale files once the guest app exists. Adjust the path if the
// frontend places them elsewhere (e.g. apps/web/src/locales).
const LOCALE_DIR = path.join(__dirname, '..', '..', 'apps', 'web', 'src', 'locales');
const TR = path.join(LOCALE_DIR, 'tr.json');
const EN = path.join(LOCALE_DIR, 'en.json');

function loadKeys(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  // Flatten one level of nesting into dotted keys.
  const out = {};
  (function walk(obj, prefix) {
    for (const [k, v] of Object.entries(obj)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, key);
      else out[key] = v;
    }
  })(raw, '');
  return out;
}

describe('US-I18N-02 Nothing is left untranslated', () => {
  test('Scenario 2.1: TR and EN have the same keys and no empty value', () => {
    // Fails now with a clear ENOENT until the locale files exist — by design.
    const tr = loadKeys(TR);
    const en = loadKeys(EN);

    const trKeys = Object.keys(tr).sort();
    const enKeys = Object.keys(en).sort();
    expect(trKeys).toEqual(enKeys);

    for (const [k, v] of Object.entries(tr)) {
      expect(String(v).trim().length).toBeGreaterThan(0);
    }
    for (const [k, v] of Object.entries(en)) {
      expect(String(v).trim().length).toBeGreaterThan(0);
    }
  });

  test.todo('Scenario 2.2: a category\'s English name is shown when the form is in English — Vitest + RTL');
  test.todo('Scenario 2.3: an API error is shown in the selected language — Vitest + RTL');
});
