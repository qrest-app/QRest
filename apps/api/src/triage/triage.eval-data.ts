/**
 * Labeled evaluation set for the triage evaluator (US-AI-06).
 *
 * The story asks for >= 100 samples, half Turkish and half English, each
 * labeled with the category and priority a human would assign. The evaluator
 * (TriageService.evaluate) runs each sample through the classifier and reports
 * category accuracy and HIGH-recall per language.
 *
 * This is a deterministic, rules-era harness so the ENDPOINT contract
 * (US-AI-06 scenario 6.1) can be met and watched now. The quality THRESHOLDS
 * (scenario 6.2: category >= 85%, HIGH recall >= 90%, D-AI-4) are a separate
 * gate that needs a real, independently-labeled corpus and a working model;
 * that stays a `test.todo` until both exist. The set is generated from labeled
 * templates rather than typed out, to stay balanced and easy to extend.
 */

import type { Priority } from './suggestion';

export interface EvalSample {
  text: string;
  lang: 'tr' | 'en';
  category: string;
  priority: Priority;
}

interface Template {
  category: string;
  priority: Priority;
  make: (noun: string) => string;
}

// English -------------------------------------------------------------------

const EN_TEMPLATES: Template[] = [
  { category: 'technical', priority: 'HIGH', make: (n) => `the ${n} is leaking badly` },
  { category: 'technical', priority: 'HIGH', make: (n) => `water is flooding from the ${n}` },
  { category: 'technical', priority: 'NORMAL', make: (n) => `the ${n} is not working` },
  { category: 'technical', priority: 'NORMAL', make: (n) => `the ${n} is broken` },
  { category: 'housekeeping', priority: 'NORMAL', make: (n) => `could I have more ${n}` },
  { category: 'housekeeping', priority: 'NORMAL', make: (n) => `please clean the ${n}` },
  { category: 'housekeeping', priority: 'LOW', make: (n) => `we would like fresh ${n} when convenient` },
  { category: 'roomService', priority: 'NORMAL', make: (n) => `can I order ${n}` },
  { category: 'roomService', priority: 'NORMAL', make: (n) => `please bring ${n} to the room` },
];

const EN_NOUNS: Record<string, string[]> = {
  technical: ['tap', 'sink', 'shower', 'toilet', 'socket', 'light'],
  housekeeping: ['towels', 'bed sheets', 'pillows', 'soap', 'shampoo', 'the room'],
  roomService: ['breakfast', 'dinner', 'coffee', 'a bottle of water', 'a sandwich', 'tea'],
};

// Turkish -------------------------------------------------------------------

const TR_TEMPLATES: Template[] = [
  { category: 'technical', priority: 'HIGH', make: (n) => `${n} çok fena sızıntı yapıyor` },
  { category: 'technical', priority: 'HIGH', make: (n) => `banyoyu su bastı, ${n} taşıyor` },
  { category: 'technical', priority: 'NORMAL', make: (n) => `${n} çalışmıyor` },
  { category: 'technical', priority: 'NORMAL', make: (n) => `${n} bozuk` },
  { category: 'housekeeping', priority: 'NORMAL', make: (n) => `biraz daha ${n} alabilir miyim` },
  { category: 'housekeeping', priority: 'NORMAL', make: (n) => `lütfen ${n} temizleyin` },
  { category: 'housekeeping', priority: 'LOW', make: (n) => `uygun olunca temiz ${n} rica ederim` },
  { category: 'roomService', priority: 'NORMAL', make: (n) => `${n} sipariş edebilir miyim` },
  { category: 'roomService', priority: 'NORMAL', make: (n) => `odaya ${n} getirir misiniz` },
];

const TR_NOUNS: Record<string, string[]> = {
  technical: ['musluk', 'lavabo', 'duş', 'tuvalet', 'priz', 'ışık'],
  housekeeping: ['havlu', 'çarşaf', 'yastık', 'sabun', 'şampuan', 'oda'],
  roomService: ['kahvaltı', 'akşam yemeği', 'kahve', 'bir şişe su', 'sandviç', 'çay'],
};

function build(lang: 'tr' | 'en', templates: Template[], nouns: Record<string, string[]>): EvalSample[] {
  const out: EvalSample[] = [];
  for (const t of templates) {
    for (const noun of nouns[t.category]) {
      out.push({ text: t.make(noun), lang, category: t.category, priority: t.priority });
    }
  }
  return out;
}

/** Balanced labeled set, generated once at module load (>= 100, half TR/EN). */
export const EVAL_SAMPLES: EvalSample[] = [
  ...build('en', EN_TEMPLATES, EN_NOUNS),
  ...build('tr', TR_TEMPLATES, TR_NOUNS),
];
