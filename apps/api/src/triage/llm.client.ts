import { Injectable, Logger } from '@nestjs/common';
import { parseModelAnswer } from './triage.logic';
import type { Priority } from './suggestion';

/**
 * LlmClient (WBS 5.7) — Groq over its OpenAI-compatible HTTPS chat API.
 *
 * Provider decided 2026-11-22 (CLAUDE.md, "Decided: AI triage provider is
 * Groq"): Gemini's free tier answered in 7–20 s or 503, so every call hit the
 * 3-second limit and fell back to the rules; Groq (`openai/gpt-oss-20b`) answers
 * in ~0.5 s median, which fits D-AI-3. The provider is swapped here only; the
 * diagrams keep the participant "AI provider" (components.md), so none change.
 *
 * Design decisions honoured here:
 *  - US-AI-05: the request body contains ONLY the free-text description and the
 *    active category names — no room number, photo, or guest/staff identifier.
 *  - D-AI-3: the call is abandoned after 3 seconds (AbortController) so the
 *    guest confirmation path never waits on a slow model (US-AI-04 falls back).
 *  - Structured output: the model is asked for a JSON object (response_format)
 *    so the answer parses deterministically; it is still validated by
 *    parseModelAnswer before use, which discards anything off-schema.
 *
 * Configuration comes from the environment, never hard-coded:
 *   GROQ_API_KEY   — API key (required to call the model)
 *   GROQ_MODEL     — model name, e.g. "openai/gpt-oss-20b"
 * Node 22 provides global fetch/AbortController, so there is no HTTP dependency.
 */

const DEFAULT_MODEL = 'openai/gpt-oss-20b';
const TIMEOUT_MS = 3000; // D-AI-3
const API_URL = 'https://api.groq.com/openai/v1/chat/completions';

export interface ClassifyResult {
  category: string | null;
  priority: Priority;
}

@Injectable()
export class LlmClient {
  private readonly logger = new Logger(LlmClient.name);

  /** True when an API key is configured; the service uses this to decide whether to try the model at all. */
  isConfigured(): boolean {
    return Boolean(process.env.GROQ_API_KEY);
  }

  private get model(): string {
    return process.env.GROQ_MODEL || DEFAULT_MODEL;
  }

  /**
   * Ask the model to classify a description into one of `categories`. Returns a
   * validated { category, priority } or null when the model is unavailable, too
   * slow (> 3s), or its answer is unusable. The caller falls back to rules.
   */
  async classify(description: string, categories: string[]): Promise<ClassifyResult | null> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        // Key goes in the Authorization header, never the query string, so it
        // never lands in proxy logs, URL error traces, or request tracing.
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
        body: JSON.stringify(this.buildRequestBody(description, categories)),
      });
      if (!res.ok) {
        this.logger.warn(`Groq responded ${res.status}; falling back to rules`);
        return null;
      }
      const data = (await res.json()) as GroqResponse;
      const raw = this.extractText(data);
      if (raw == null) return null;
      return parseModelAnswer(raw, categories);
    } catch (err) {
      // Abort (timeout), network error, or bad JSON — all mean "use the fallback".
      const reason = err instanceof Error ? err.name : 'unknown error';
      this.logger.warn(`Groq call failed (${reason}); falling back to rules`);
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
   * The request body (Groq's OpenAI-compatible chat/completions shape). Sends
   * only the description and category names (US-AI-05), pins temperature to 0,
   * and asks for a JSON object. The priority definitions match the decided
   * prompt (CLAUDE.md): HIGH when damage or harm would follow if it waits.
   */
  private buildRequestBody(description: string, categories: string[]): unknown {
    const system =
      'You triage a hotel guest request into a category and a priority. ' +
      'Choose the single best category for the description from the list, or null if none fit. ' +
      'Priority: HIGH = damage or harm if it waits (water leaking, overflowing or flooding; ' +
      'sparks, shocks, burning smell; fire, smoke, gas; a safety or health risk) — when unsure ' +
      'between NORMAL and HIGH for these, choose HIGH. NORMAL = a broken item with no damage or ' +
      'risk, and ordinary requests. LOW = can wait. ' +
      'Answer as JSON only: {"category": <one of the category names or null>, ' +
      '"priority": "LOW" | "NORMAL" | "HIGH"}.';
    const user = `Categories: ${categories.join(', ')}\nDescription: ${description}`;

    return {
      model: this.model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    };
  }

  private extractText(data: GroqResponse): string | null {
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return null;
    const text = content.trim();
    return text.length > 0 ? text : null;
  }
}

// Minimal shape of the Groq chat/completions response we read.
interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
}
