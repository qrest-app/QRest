import { HttpStatus, Injectable } from '@nestjs/common';
import type { Category, Prisma } from '@prisma/client';
import { ApiErrorCode, FieldErrorCode, RequestStatus } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { serializable } from '../common/transactions';
import { isUuid } from '../common/uuid';
import { bodyField, FieldErrors } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';
import { openRequestJson } from './admin-json';

export type Language = 'tr' | 'en';

/** One category as the guest form shows it: the name in one language. */
export interface CategoryOption {
  id: string;
  name: string;
}

const MAX_NAME_LENGTH = 60;
/** One week. An upper bound only against typing mistakes; no requirement sets one. */
const MAX_SLA_TARGET_MINUTES = 7 * 24 * 60;

const categoryNotFound = () => new ApiException(HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND, 'Category not found');

/**
 * Categories (US-FORM-01, US-ADMIN-03). A category is deactivated, never erased
 * (D-ADMIN-1); its requests keep it.
 *
 * nameEN is unique (ignoring case) over all categories, active or not: responses
 * use it as the readable key `category` (components.md section 4), so two
 * categories with one nameEN would be indistinguishable in every answer.
 */
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Only active categories (US-FORM-01 1.1; a deactivated one is no longer
   * offered, US-ADMIN-03 3.3), named in the asked language, sorted by that name.
   */
  async listActive(lang: Language): Promise<CategoryOption[]> {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, nameTR: true, nameEN: true },
    });
    return rows
      .map((c) => ({ id: c.id, name: lang === 'tr' ? c.nameTR : c.nameEN }))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }

  /**
   * GET /admin/categories (approved by Güney, PR #11): every category, inactive
   * ones included, with both names and its number of requests over all time.
   * Sorted by nameEN.
   */
  async listAll(): Promise<(Category & { requestCount: number })[]> {
    const rows = await this.prisma.category.findMany({
      include: { _count: { select: { requests: true } } },
      orderBy: { nameEN: 'asc' },
    });
    return rows.map(({ _count, ...category }) => ({ ...category, requestCount: _count.requests }));
  }

  /** GET /departments (approved by Güney, PR #11): id and stored name of each department, sorted by name. */
  async listDepartments(): Promise<{ id: string; name: string }[]> {
    return this.prisma.department.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
  }

  /** POST /admin/categories `{ nameTR, nameEN, departmentId, slaTargetMinutes }` (US-ADMIN-03 3.1, 3.2). */
  async create(body: unknown): Promise<Category> {
    const errors = new FieldErrors();
    const nameTR = this.parseName(bodyField(body, 'nameTR'), 'nameTR', errors);
    const nameEN = this.parseName(bodyField(body, 'nameEN'), 'nameEN', errors);
    const slaTargetMinutes = this.parseTarget(bodyField(body, 'slaTargetMinutes'), errors);
    const departmentId = await this.parseDepartment(bodyField(body, 'departmentId'), errors);
    errors.throwIfAny();

    return serializable(this.prisma, async (tx) => {
      await this.assertNameFree(tx, nameEN!, null);
      return tx.category.create({
        data: { nameTR: nameTR!, nameEN: nameEN!, departmentId: departmentId!, slaTargetMinutes: slaTargetMinutes! },
      });
    });
  }

  /**
   * PATCH /admin/categories/:id with any of the four fields.
   * - A new target applies to new requests only: each request keeps the target
   *   it was created with (D-ADMIN-3, US-ADMIN-03 3.4); nothing else is updated.
   * - A new department moves the category's CREATED requests to the new queue.
   *   It is refused (409 HAS_OPEN_REQUESTS) while requests of the category are
   *   ASSIGNED or IN_PROGRESS: they would be held by staff of the old department.
   */
  async update(id: string, body: unknown): Promise<Category> {
    const errors = new FieldErrors();
    const data: Prisma.CategoryUncheckedUpdateInput = {};
    if (bodyField(body, 'nameTR') !== undefined) data.nameTR = this.parseName(bodyField(body, 'nameTR'), 'nameTR', errors) ?? undefined;
    if (bodyField(body, 'nameEN') !== undefined) data.nameEN = this.parseName(bodyField(body, 'nameEN'), 'nameEN', errors) ?? undefined;
    if (bodyField(body, 'slaTargetMinutes') !== undefined) {
      data.slaTargetMinutes = this.parseTarget(bodyField(body, 'slaTargetMinutes'), errors) ?? undefined;
    }
    if (bodyField(body, 'departmentId') !== undefined) {
      data.departmentId = (await this.parseDepartment(bodyField(body, 'departmentId'), errors)) ?? undefined;
    }
    errors.throwIfAny();
    if (!isUuid(id)) throw categoryNotFound();

    return serializable(this.prisma, async (tx) => {
      const category = await tx.category.findUnique({ where: { id } });
      if (!category) throw categoryNotFound();
      if (typeof data.nameEN === 'string') await this.assertNameFree(tx, data.nameEN, id);
      if (typeof data.departmentId === 'string' && data.departmentId !== category.departmentId) {
        const open = await tx.request.findMany({
          where: { categoryId: id, status: { in: [RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS] } },
          select: { id: true, status: true, room: { select: { roomNumber: true } } },
        });
        if (open.length > 0) {
          throw new ApiException(
            HttpStatus.CONFLICT,
            ApiErrorCode.HAS_OPEN_REQUESTS,
            'Requests of this category are held by staff of its department',
            { openRequests: open.map(openRequestJson) },
          );
        }
      }
      return tx.category.update({ where: { id }, data });
    });
  }

  /** DELETE /admin/categories/:id: no longer offered; existing requests keep it (US-ADMIN-03 3.3). */
  async deactivate(id: string): Promise<Category> {
    if (!isUuid(id)) throw categoryNotFound();
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) throw categoryNotFound();
    if (!category.isActive) return category;
    return this.prisma.category.update({ where: { id }, data: { isActive: false } });
  }

  /**
   * `?lang=tr|en`. Without it English, as D-I18N-1 uses English for every browser
   * that is not Turkish; the Web app always sends its language.
   */
  static parseLanguage(lang: unknown): Language {
    if (lang === undefined) return 'en';
    if (lang === 'tr' || lang === 'en') return lang;
    throw new ApiException(HttpStatus.BAD_REQUEST, ApiErrorCode.VALIDATION_FAILED, 'lang must be tr or en', {
      errors: { lang: FieldErrorCode.INVALID },
    });
  }

  private async assertNameFree(tx: Prisma.TransactionClient, nameEN: string, exceptId: string | null): Promise<void> {
    const same = await tx.category.findFirst({
      where: { nameEN: { equals: nameEN, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
    });
    if (same) throw new ApiException(HttpStatus.CONFLICT, ApiErrorCode.ALREADY_EXISTS, 'A category with this English name exists');
  }

  /** Trimmed, 1 to 60 characters. */
  private parseName(value: unknown, field: string, errors: FieldErrors): string | null {
    if (typeof value !== 'string' || value.trim() === '') {
      errors.add(field, FieldErrorCode.REQUIRED);
      return null;
    }
    if ([...value.trim()].length > MAX_NAME_LENGTH) {
      errors.add(field, FieldErrorCode.TOO_LONG);
      return null;
    }
    return value.trim();
  }

  /** A whole number of minutes from 1 to one week; 0, -5 and 2.5 are refused (US-ADMIN-03 3.2). */
  private parseTarget(value: unknown, errors: FieldErrors): number | null {
    if (value === undefined || value === null || value === '') {
      errors.add('slaTargetMinutes', FieldErrorCode.REQUIRED);
      return null;
    }
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_SLA_TARGET_MINUTES) {
      errors.add('slaTargetMinutes', FieldErrorCode.INVALID);
      return null;
    }
    return value;
  }

  private async parseDepartment(value: unknown, errors: FieldErrors): Promise<string | null> {
    if (value === undefined || value === null || value === '') {
      errors.add('departmentId', FieldErrorCode.REQUIRED);
      return null;
    }
    const department = isUuid(value) ? await this.prisma.department.findUnique({ where: { id: value } }) : null;
    if (!department) {
      errors.add('departmentId', FieldErrorCode.UNKNOWN_DEPARTMENT);
      return null;
    }
    return department.id;
  }
}
