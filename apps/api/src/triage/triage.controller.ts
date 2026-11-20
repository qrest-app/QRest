import { Body, Controller, Get, Post } from '@nestjs/common';
import { UserRole } from '@qrest/shared';
import { Roles } from '../auth/decorators';
import { TriageService } from './triage.service';
import type { EvaluationReport } from './triage.service';
import type { Suggestion } from './suggestion';

/**
 * TriageModule routes (components.md, section 2; backend-services.puml).
 *
 * Both routes are staff-only tools, restricted to managers and admins
 * (@Roles — enforced by the global RolesGuard, WBS 5.3). The per-request
 * suggestion that runs when a guest submits a form is produced inside the
 * request flow (RequestsModule calls TriageService), not through this
 * controller.
 */
@Controller('triage')
export class TriageController {
  constructor(private readonly triage: TriageService) {}

  /** Suggest a category/priority/assignee for a description (advisory; never assigns). */
  @Post('suggest')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  async suggest(@Body() body: SuggestBody): Promise<Suggestion> {
    return this.triage.suggest(body?.description ?? '', body?.categoryId ?? null, body?.categories ?? []);
  }

  /** Classifier quality over the labeled set, per language (US-AI-06). */
  @Get('eval')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  eval(): EvaluationReport {
    return this.triage.evaluate();
  }
}

interface SuggestBody {
  description?: string;
  categoryId?: string | null;
  categories?: string[];
}
