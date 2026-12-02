/**
 * The ex.phil. study questions ("studiespørsmål") with key points and a
 * sample short answer for each, for the Kortsvar practice page. The data
 * is built from pensum/exphil/oving/kortsvar by scripts/build-kortsvar.ts.
 */

import data from "@/lib/kortsvar.json";
import { normalize } from "@/lib/stage-gate";

export type KortsvarPoint = {
  text: string;
  /** An answer covers the point when it contains one of these */
  keywords: string[];
};

export type KortsvarQuestion = {
  id: string;
  group: string;
  section: string;
  question: string;
  lesson: string;
  points: KortsvarPoint[];
  answer: string;
};

export const KORTSVAR = data as KortsvarQuestion[];

export const KORTSVAR_GROUPS = [...new Set(KORTSVAR.map((q) => q.group))];

/**
 * Whether the text has the keyword at the start of a word. Keywords are
 * word stems ("relevan" finds relevant and relevans); short ones must be the
 * whole word, so "mot" finds mot but not motiv.
 */
function hasKeyword(text: string, keyword: string) {
  const k = normalize(keyword);
  if (!k) return false;
  const words = ` ${text} `;
  return k.length <= 4 ? words.includes(` ${k} `) : words.includes(` ${k}`);
}

/** Which key points an answer seems to cover, by index */
export function coveredPoints(question: KortsvarQuestion, answer: string) {
  const text = normalize(answer);
  const found = new Set<number>();
  if (!text) return found;
  question.points.forEach((p, i) => {
    if (p.keywords.some((k) => hasKeyword(text, k))) found.add(i);
  });
  return found;
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
