import { HttpStatus } from '@nestjs/common';
import { ApiErrorCode, FieldErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { isUuid } from '../common/uuid';
import { PHOTO_TYPES, PhotoContentType, PhotoFile } from '../storage/storage.service';

/** D-FORM-1. */
export const MAX_DESCRIPTION_LENGTH = 500;
/** D-FORM-3. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Longest clientRequestId accepted; the Web app sends a UUID (36 characters). */
const MAX_IDEMPOTENCY_KEY_LENGTH = 100;

/** The part of an uploaded file (multer, memory storage) that the form reads. */
export interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

/** An active category, as RequestsService reads it once per create (create-request.puml, step "read active Categories"). */
export interface ActiveCategory {
  id: string;
  departmentId: string;
  slaTargetMinutes: number;
}

/** A form that passed every check. */
export interface GuestForm {
  category: ActiveCategory;
  /** Exactly as the guest wrote it (US-FORM-02 2.1); only its length is checked after trimming. */
  description: string;
  /** form.clientRequestId; null means "no duplicate check" (components.md 5.3). */
  idempotencyKey: string | null;
  photo: PhotoFile | null;
}

/**
 * Checks the guest form (create-request.puml, "Check that the chosen categoryId is
 * in the active list ..."). All fields are checked, not only the first wrong one,
 * so the guest sees every problem at once.
 *
 * On any error: HTTP 400
 * `{ code: VALIDATION_FAILED, errors: { <field>: FieldErrorCode }, submitted: { categoryId, description } }`.
 * `submitted` gives back what the guest entered, so the form keeps its fields
 * (US-FORM-03 3.3). The photo is not sent back.
 *
 * Only `categoryId` names the category; a category name is not accepted
 * (decision of Güney for this step).
 */
export function parseGuestForm(
  form: unknown,
  photo: UploadedPhoto | undefined,
  idempotencyKey: unknown,
  activeCategories: ActiveCategory[],
): GuestForm {
  const fields = typeof form === 'object' && form !== null ? (form as Record<string, unknown>) : {};
  const errors: Record<string, FieldErrorCode> = {};

  let category: ActiveCategory | undefined;
  if (fields.categoryId === undefined || fields.categoryId === '') {
    errors.categoryId = FieldErrorCode.REQUIRED;
  } else {
    category = isUuid(fields.categoryId) ? activeCategories.find((c) => c.id === fields.categoryId) : undefined;
    if (!category) errors.categoryId = FieldErrorCode.UNKNOWN_CATEGORY;
  }

  const description = fields.description;
  if (typeof description !== 'string' || description.trim() === '') {
    errors.description = FieldErrorCode.REQUIRED;
  } else if ([...description.trim()].length > MAX_DESCRIPTION_LENGTH) {
    // Counted in characters (code points), so an emoji counts as one, not two.
    errors.description = FieldErrorCode.TOO_LONG;
  }

  let key: string | null = null;
  if (idempotencyKey !== undefined && idempotencyKey !== null && idempotencyKey !== '') {
    if (typeof idempotencyKey === 'string' && idempotencyKey.length <= MAX_IDEMPOTENCY_KEY_LENGTH) {
      key = idempotencyKey;
    } else {
      errors.clientRequestId = FieldErrorCode.INVALID;
    }
  }

  let photoFile: PhotoFile | null = null;
  if (photo) {
    // The type the browser declared is trusted here; the photo routes always send
    // the stored type with "X-Content-Type-Options: nosniff", so a file that is not
    // really an image cannot run as anything else in a browser.
    if (!(photo.mimetype in PHOTO_TYPES)) {
      errors.photo = FieldErrorCode.UNSUPPORTED_TYPE;
    } else if (photo.size > MAX_PHOTO_BYTES) {
      errors.photo = FieldErrorCode.TOO_LARGE;
    } else {
      photoFile = { buffer: photo.buffer, contentType: photo.mimetype as PhotoContentType };
    }
  }

  if (Object.keys(errors).length > 0 || !category) {
    throw new ApiException(HttpStatus.BAD_REQUEST, ApiErrorCode.VALIDATION_FAILED, 'The form has invalid fields', {
      errors,
      submitted: {
        categoryId: typeof fields.categoryId === 'string' ? fields.categoryId : undefined,
        description: typeof description === 'string' ? description : undefined,
      },
    });
  }
  return { category, description: description as string, idempotencyKey: key, photo: photoFile };
}
