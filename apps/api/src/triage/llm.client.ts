import { Injectable, Logger } from '@nestjs/common';
import { parseModelAnswer } from './triage.logic';
import type { Priority } from './suggestion';

/**
 * LlmClient (WBS 5.7) — Google Gemini over its HTTPS JSON API.
 *
 * Design decisions honoured here:
 *  - US-AI-05: the request body contains ONLY the free-text description and the
 *    active category names — no room number, photo, or guest/staff identifier.
 *  - D-AI-3: the call is abandoned after 3 seconds (AbortController) so the
 *    guest confirmation path never waits on a slow model (US-AI-04 falls back).
 *  - Structured output: the model is asked for JSON (responseMimeType +
 *    responseSchema) so the answer parses deterministically; it is still
 *    validated by parseModelAnswer before use.
 *
 * Configuration comes from the environment, never hard-coded:
 *   GEMINI_API_KEY   — API key (required to call the model)
 *   GEMINI_MODEL     — model name, e.g. "gemini-3.8-flash"
 * Node 22 provides global fetch/AbortController, so there is no HTTP dependency.
 */

const DEFAULT_MODEL = 'gemini-3.8-flash';
const TIMEOUT_MS = 3000; // D-AI-3
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface ClassifyResult {
  category: string | null;
  priority: Priority;
}

@Injectable()
export class LlmClient {
  private readonly logger = new Logger(LlmClient.name);

  /** True when an API key is configured; the service uses this to decide whether to try the model at all. */
  isConfigured(): boolean {
    return Boolean(process.env.GEMINI_API_KEY);
  }

  private get model(): string {
    return process.env.GEMINI_MODEL || DEFAULT_MODEL;
  }

  /**
   * Ask the model to classify a description into one of `categories`. Returns a
   * validated { category, priority } or null when the model is unavailable, too
   * slow (> 3s), or its answer is unusable. The caller falls back to rules.
   */
  async classify(description: string, categories: string[]): Promise<ClassifyResult | null> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/${this.model}:generateContent`, {
        method: 'POST',
        // Key goes in a header, not the query string, so it never lands in
        // proxy logs, URL error traces, or request tracing.
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal: controller.signal,
        body: JSON.stringify(this.buildRequestBody(description, categories)),
      });
      if (!res.ok) {
        this.logger.warn(`Gemini responded ${res.status}; falling back to rules`);
        return null;
      }
      const data = (await res.json()) as GeminiResponse;
      const raw = this.extractText(data);
      if (raw == null) return null;
      return parseModelAnswer(raw, categories);
    } catch (err) {
      // Abort (timeout), network error, or bad JSON — all mean "use the fallback".
      const reason = err instanceof Error ? err.name : 'unknown error';
      this.logger.warn(`Gemini call failed (${reason}); falling back to rules`);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Re-exported so callers can validate a raw answer with the same rules. */
  parseModelAnswer(raw: string, categories: string[]): ClassifyResult | null {
    return parseModelAnswer(raw, categories);
  }

  /**
   * The request body. Sends only the description and category names, and pins
   * the answer to a JSON object with a category (one of the names, or null) and
   * a priority enum.
   */
  private buildRequestBody(description: string, categories: string[]): unknown {
    const prompt =
      'You triage a hotel guest request. Choose the single best category for the ' +
      'description from this list, or null if none fit, and a priority of LOW, ' +
      'NORMAL, or HIGH (HIGH for anything urgent such as flooding, electrical, or ' +
      'safety). Answer as JSON only.\n' +
      `Categories: ${categories.join(', ')}\n` +
      `Description: ${description}`;

    return {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            category: { type: 'STRING', nullable: true, enum: categories },
            priority: { type: 'STRING', enum: ['LOW', 'NORMAL', 'HIGH'] },
          },
          required: ['priority'],
        },
      },
    };
  }

  private extractText(data: GeminiResponse): string | null {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!parts || parts.length === 0) return null;
    const text = parts.map((p) => p.text ?? '').join('').trim();
    return text.length > 0 ? text : null;
  }
}

// Minimal shape of the Gemini generateContent response we read.
interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}
