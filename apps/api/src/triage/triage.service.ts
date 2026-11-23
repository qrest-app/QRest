import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LlmClient } from './llm.client';
import { EVAL_SAMPLES } from './triage.eval-data';
import {
  classifyByRules as rulesClassify,
  pickAssignee,
  type StaffLoad,
} from './triage.logic';
import type { Priority, Suggestion } from './suggestion';

/**
 * TriageService (WBS 5.7). Produces advisory suggestions; it NEVER assigns a
 * request (D-3) — `suggest` returns a suggested assignee at most.
 *
 * The model is tried first with a 3-second budget (LlmClient); on any failure
 * the keyword rules take over (US-AI-04). Only the description and category
 * names ever reach the model (US-AI-05) — enforced in LlmClient.
 */
@Injectable()
export class TriageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
  ) {}

  /**
   * Suggest a category and priority for a new request, and a least-busy
   * assignee in the suggested category's department. `categoryId` is the
   * category the guest already chose; it is kept (the suggestion is advisory,
   * D-AI-2) and used as a hint when the model/rules return nothing.
   */
  async suggest(description: string, categoryId: string | null, categories: string[]): Promise<Suggestion> {
    const base = await this.classify(description, categories);

    // Load the guest's chosen category once: its name is the fallback when
    // nothing is suggested, and its department is where the assignee is picked.
    const chosen = categoryId
      ? await this.prisma.category.findUnique({
          where: { id: categoryId },
          select: { nameEN: true, departmentId: true },
        })
      : null;

    // Keep the suggested category, falling back to the guest's own choice (D-AI-2).
    const category = base.category ?? (chosen ? chosen.nameEN : null);

    // components.md 2.1 / suggest-triage.puml (step 7): the assignee follows the
    // department of the category the GUEST chose, not the suggested one
    // (#26, Nisanur). Only when the guest sent no category do we fall back to the
    // suggested category's department.
    const departmentId = chosen
      ? chosen.departmentId
      : category
        ? await this.departmentIdFor(category)
        : null;

    const assignee = departmentId ? await this.suggestAssignee(departmentId) : null;
    return { category, priority: base.priority, assignee, source: base.source };
  }

  /** Suggest from free text alone (no chosen category) — used by the evaluator. */
  async suggestForText(description: string): Promise<Suggestion> {
    const categories = await this.activeCategoryNames();
    const base = await this.classify(description, categories);
    const assignee = base.category ? await this.suggestAssignee(await this.departmentIdFor(base.category)) : null;
    return { category: base.category, priority: base.priority, assignee, source: base.source };
  }

  /** Keyword fallback classifier (US-AI-04), exposed for callers and tests. */
  classifyByRules(description: string, categories: string[]): { category: string | null; priority: Priority; source: 'RULES' | 'NONE' } {
    return rulesClassify(description, categories);
  }

  /**
   * The least-busy active staff member in a department (US-AI-03). Reads the
   * eligible staff and their open-request counts from the database, then uses
   * the pure `pickAssignee`. Returns a username or null.
   */
  async suggestAssignee(departmentId: string | null): Promise<string | null> {
    if (!departmentId) return null;
    const staff = await this.prisma.user.findMany({
      where: {
        departmentId,
        isActive: true,
        role: 'STAFF',
      },
      select: {
        username: true,
        _count: {
          select: { assignedRequests: { where: { status: { in: ['ASSIGNED', 'IN_PROGRESS'] } } } },
        },
      },
    });
    const load: StaffLoad[] = staff.map((s: { username: string; _count: { assignedRequests: number } }) => ({
      username: s.username,
      department: departmentId,
      active: true,
      openRequests: s._count.assignedRequests,
    }));
    return pickAssignee(load);
  }

  /**
   * Evaluate the classifier over the labeled set (US-AI-06). Reports category
   * accuracy and HIGH-recall per language. The thresholds (D-AI-4) are a
   * separate quality gate over a real corpus (US-AI-06 scenario 6.2).
   */
  evaluate(): EvaluationReport {
    const categories = Array.from(new Set(EVAL_SAMPLES.map((s) => s.category)));
    const report: EvaluationReport = {
      sampleSize: EVAL_SAMPLES.length,
      tr: this.scoreLanguage('tr', categories),
      en: this.scoreLanguage('en', categories),
    };
    return report;
  }

  // --- internals ------------------------------------------------------------

  /** Model first (3s budget), rules on any failure. */
  private async classify(description: string, categories: string[]): Promise<{ category: string | null; priority: Priority; source: Suggestion['source'] }> {
    if (this.llm.isConfigured()) {
      const fromModel = await this.llm.classify(description, categories);
      if (fromModel) {
        // Safety net (decision item 3): HIGH if the model OR the rules say HIGH.
        // The model can under-rate an emergency (results vary even at
        // temperature 0), so a HIGH keyword still forces HIGH. The model's
        // category and source: 'LLM' are kept; only the priority is raised.
        const byRules = rulesClassify(description, categories);
        const priority = byRules.priority === 'HIGH' ? 'HIGH' : fromModel.priority;
        return { category: fromModel.category, priority, source: 'LLM' };
      }
    }
    const fromRules = rulesClassify(description, categories);
    return { category: fromRules.category, priority: fromRules.priority, source: fromRules.source };
  }

  private scoreLanguage(lang: 'tr' | 'en', categories: string[]): LanguageScore {
    const samples = EVAL_SAMPLES.filter((s) => s.lang === lang);
    let categoryHits = 0;
    let highTotal = 0;
    let highHits = 0;
    for (const s of samples) {
      const predicted = rulesClassify(s.text, categories);
      if (predicted.category === s.category) categoryHits += 1;
      if (s.priority === 'HIGH') {
        highTotal += 1;
        if (predicted.priority === 'HIGH') highHits += 1;
      }
    }
    return {
      categoryAccuracy: samples.length ? categoryHits / samples.length : 0,
      highRecall: highTotal ? highHits / highTotal : 0,
    };
  }

  private async activeCategoryNames(): Promise<string[]> {
    const cats = await this.prisma.category.findMany({ where: { isActive: true }, select: { nameEN: true } });
    return cats.map((c: { nameEN: string }) => c.nameEN);
  }

  private async departmentIdFor(categoryNameEN: string): Promise<string | null> {
    const cat = await this.prisma.category.findFirst({
      where: { nameEN: categoryNameEN },
      select: { departmentId: true },
    });
    return cat ? cat.departmentId : null;
  }
}

export interface LanguageScore {
  categoryAccuracy: number;
  highRecall: number;
}

export interface EvaluationReport {
  sampleSize: number;
  tr: LanguageScore;
  en: LanguageScore;
}
