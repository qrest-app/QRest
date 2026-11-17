import { HttpStatus, Injectable } from '@nestjs/common';
import { ApiErrorCode, FieldErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../prisma/prisma.service';

export type Language = 'tr' | 'en';

/** One category as the guest form shows it: the name in one language. */
export interface CategoryOption {
  id: string;
  name: string;
}

/**
 * Categories (US-FORM-01, US-ADMIN-03). This step: the list for the guest form.
 * Create, update and deactivate follow with the admin step.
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
}
