/**
 * The notice shown after an action (claimed, saved, refused...), kept as the
 * recipe of its sentence, a message key with its values, and not as the
 * sentence itself. The text is made with t() when the notice is shown, so it
 * follows a language switch like the rest of the screen (US-I18N-01, D-I18N-3).
 * Before, the text was made at the moment of the action and stayed in that
 * language (found on staging during the P1 rehearsal, 2026-11-27).
 */
import { useQueryClient } from '@tanstack/react-query';
import { describeOpenRequests } from './admin/open-requests';
import { useI18n } from './i18n';
import type { Category, OpenRequestRef } from './types';

/**
 * A value inside a message: plain text or a number, another message (a status
 * or priority label), a name kept in both languages, a category of the active
 * list (its name is read again in the current language, because GET
 * /categories?lang= sends one language only), or the open requests of a 409
 * HAS_OPEN_REQUESTS (D-ADMIN-2).
 */
export type MessageValue =
  | string
  | number
  | Message
  | { tr: string; en: string }
  | { categoryId: string; fallback: string }
  | { openRequests: OpenRequestRef[] };

export type Message = { key: string; values?: Record<string, MessageValue> };

export type Notice = Message & { tone: 'success' | 'error' };

/** Turns a message into text in the current language. */
export function useMessageText(): (message: Message) => string {
  const { t, lang, categoryName } = useI18n();
  const queryClient = useQueryClient();
  const value = (v: MessageValue): string | number => {
    if (typeof v === 'string' || typeof v === 'number') return v;
    if ('key' in v) return text(v);
    if ('openRequests' in v) return describeOpenRequests(v.openRequests, t);
    if ('categoryId' in v) {
      // The active list of the current language (useActiveCategories); read, not fetched here.
      const list = queryClient.getQueryData<Category[]>(['categories', 'active', lang]);
      const category = list?.find((c) => c.id === v.categoryId);
      return category ? categoryName(category) : v.fallback;
    }
    return lang === 'tr' ? v.tr : v.en;
  };
  const text = (message: Message): string =>
    t(
      message.key,
      message.values && Object.fromEntries(Object.entries(message.values).map(([name, v]) => [name, value(v)])),
    );
  return text;
}
