'use strict';

/**
 * D1 unit tests — the guest form validation (issue #26, group 2).
 *
 * `parseGuestForm(form, photo, idempotencyKey, activeCategories)` is a pure function
 * (requests/guest-form.js): no database, no HTTP. On a bad form it throws an
 * ApiException whose body (err.getResponse()) is
 * `{ code: 'VALIDATION_FAILED', message, errors: { <field>: FieldErrorCode }, submitted }`.
 * Loaded from the compiled API output, as src/app.js does. Each test is named after the
 * user-story **scenario** it checks (the scenario numbers of docs/requirements/request-form.md
 * and i18n-accessibility.md), with #26's case number in brackets, so the traceability
 * matrix links each one. Where no scenario fits (an unknown-category id or a category
 * name), the test keeps only the story id and counts as a general test of that story.
 */

const { parseGuestForm } = require('../../apps/api/dist/requests/guest-form');

// One active category with a real UUID id (issue #26).
const CAT = { id: '11111111-1111-4111-8111-111111111111', departmentId: 'd', slaTargetMinutes: 30 };
const CATS = [CAT];

/** Call parseGuestForm expecting it to throw, and return the error body. */
function errorOf(form, photo, idempotencyKey, cats = CATS) {
  try {
    parseGuestForm(form, photo, idempotencyKey, cats);
  } catch (e) {
    if (typeof e.getResponse === 'function') return e.getResponse();
    throw e;
  }
  throw new Error('expected parseGuestForm to throw a validation error');
}

describe('Guest form validation (D1, #26 group 2)', () => {
  test('US-FORM-01 1.2 (#26 2.1): a missing or empty categoryId is REQUIRED', () => {
    expect(errorOf({ description: 'Towels please' }, undefined, null).errors.categoryId).toBe('REQUIRED');
    expect(errorOf({ categoryId: '', description: 'Towels please' }, undefined, null).errors.categoryId).toBe('REQUIRED');
  });

  test('US-FORM-01 (#26 2.2): a UUID that is not an active category is UNKNOWN_CATEGORY', () => {
    const otherUuid = '22222222-2222-4222-8222-222222222222';
    expect(errorOf({ categoryId: otherUuid, description: 'Towels please' }, undefined, null).errors.categoryId).toBe(
      'UNKNOWN_CATEGORY',
    );
  });

  test('US-FORM-01 (#26 2.3): a category name instead of an id is UNKNOWN_CATEGORY (names are never accepted)', () => {
    const body = errorOf({ categoryId: 'Housekeeping', description: 'Towels please' }, undefined, null);
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.errors.categoryId).toBe('UNKNOWN_CATEGORY');
    // the form is kept: submitted echoes what the guest entered (US-FORM-03 3.3)
    expect(body.submitted).toEqual({ categoryId: 'Housekeeping', description: 'Towels please' });
  });

  test('US-FORM-02 2.2 (#26 2.4): an empty, whitespace-only or missing description is REQUIRED', () => {
    expect(errorOf({ categoryId: CAT.id, description: '' }, undefined, null).errors.description).toBe('REQUIRED');
    expect(errorOf({ categoryId: CAT.id, description: '   ' }, undefined, null).errors.description).toBe('REQUIRED');
    expect(errorOf({ categoryId: CAT.id }, undefined, null).errors.description).toBe('REQUIRED');
  });

  test('US-FORM-02 2.2 (#26 2.5): 500 characters is accepted, 501 is TOO_LONG (D-FORM-1)', () => {
    const ok = parseGuestForm({ categoryId: CAT.id, description: 'a'.repeat(500) }, undefined, null, CATS);
    expect(ok.description).toHaveLength(500);
    expect(errorOf({ categoryId: CAT.id, description: 'a'.repeat(501) }, undefined, null).errors.description).toBe(
      'TOO_LONG',
    );
  });

  test('US-FORM-02 2.1 (#26 2.6): 500 emoji are accepted — counted in code points, not UTF-16 units', () => {
    const emoji = '😀'.repeat(500); // 500 code points, 1000 UTF-16 units
    const ok = parseGuestForm({ categoryId: CAT.id, description: emoji }, undefined, null, CATS);
    expect(ok.description).toBe(emoji);
  });

  test('US-I18N-03 3.1 (#26 2.7): the description is kept exactly — spaces, newline and markup (also US-FORM-02 2.1)', () => {
    const raw = '  Havlu lütfen\n<b>';
    const ok = parseGuestForm({ categoryId: CAT.id, description: raw }, undefined, null, CATS);
    expect(ok.description).toBe(raw);
  });

  test('US-FORM-03 3.3 (#26 2.8): a non-image photo (application/pdf) is UNSUPPORTED_TYPE', () => {
    const pdf = { buffer: Buffer.from('%PDF-'), mimetype: 'application/pdf', size: 1024 };
    expect(errorOf({ categoryId: CAT.id, description: 'Towels please' }, pdf, null).errors.photo).toBe(
      'UNSUPPORTED_TYPE',
    );
  });

  test('US-FORM-03 3.1, 3.3 (#26 2.9): a JPEG of exactly 5 MB is accepted, 5 MB + 1 byte is TOO_LARGE (D-FORM-3)', () => {
    const fiveMB = 5 * 1024 * 1024;
    // parseGuestForm reads photo.size, so the buffer itself can be small.
    const ok = parseGuestForm(
      { categoryId: CAT.id, description: 'Towels please' },
      { buffer: Buffer.from('x'), mimetype: 'image/jpeg', size: fiveMB },
      null,
      CATS,
    );
    expect(ok.photo).not.toBeNull();
    expect(ok.photo.contentType).toBe('image/jpeg');

    const tooBig = { buffer: Buffer.from('x'), mimetype: 'image/jpeg', size: fiveMB + 1 };
    expect(errorOf({ categoryId: CAT.id, description: 'Towels please' }, tooBig, null).errors.photo).toBe('TOO_LARGE');
  });

  test('US-FORM-03 3.2 (#26 valid form): a valid form with no photo returns the category, the text and no photo', () => {
    const ok = parseGuestForm({ categoryId: CAT.id, description: 'Towels please' }, undefined, null, CATS);
    expect(ok.category).toEqual(CAT);
    expect(ok.description).toBe('Towels please');
    expect(ok.photo).toBeNull();
    expect(ok.idempotencyKey).toBeNull();
  });
});
