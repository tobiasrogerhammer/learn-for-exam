/**
 * The text of a lesson cut into short passages for search, each tagged with
 * the chapter it belongs to. Chapters are split the same way as the lesson
 * view does it (lessonChapters in src/lib/lesson-flow.ts), so a search hit
 * opens the right chapter.
 */

import { frontMatterCount } from "./frontMatter";

type SectionLike = { title: string; text: string };

export type Passage = { chapter: number; chapterTitle: string; text: string };

/** Short enough to read as a result and to keep search results small */
const TARGET = 600;

/** The chapters of a lesson as plain text, in the same order as the lesson view */
export function chapterTexts(
  title: string,
  markdown: string | undefined,
  sections: SectionLike[],
): { title: string; text: string }[] {
  if (markdown) {
    const source = markdown.replace(/^\[\^([^\]]+)\]:.*$/gm, "");
    const parts = source.split(/^## +/m);
    const intro = parts[0].replace(/^# .*$/m, "").trim();
    const chapters = parts.slice(1).map((part) => {
      const newline = part.indexOf("\n");
      return {
        title: (newline < 0 ? part : part.slice(0, newline)).trim(),
        text: newline < 0 ? "" : part.slice(newline + 1),
      };
    });
    if (chapters.length === 0) return intro ? [{ title, text: plain(intro) }] : [];
    if (intro) chapters[0].text = `${intro}\n\n${chapters[0].text}`;
    return chapters.map((c) => ({ title: c.title, text: plain(c.text) }));
  }
  const front = frontMatterCount(sections);
  const preface = sections
    .slice(0, front)
    .map((s) => s.text)
    .join("\n\n");
  return sections.slice(front).map((s, i) => ({
    title: s.title,
    // Plain text keeps its line breaks as paragraphs
    text: (i === 0 && preface ? `${preface}\n\n${s.text}` : s.text).replace(/\n+/g, "\n\n"),
  }));
}

/** Markdown without the markup, so results read as ordinary text */
function plain(markdown: string): string {
  return markdown
    .replace(/\[\^[^\]]+\]/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, "")
    .replace(/\|/g, " ")
    .replace(/\*\*|__|`/g, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[ \t]+/g, " ");
}

/** Paragraphs, with very long ones cut at sentence ends */
function units(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/\n\s*\n/)) {
    const paragraph = raw.replace(/\s+/g, " ").trim();
    if (!paragraph) continue;
    if (paragraph.length <= TARGET * 1.5) {
      out.push(paragraph);
      continue;
    }
    let current = "";
    for (const sentence of paragraph.split(/(?<=[.!?])\s+/)) {
      if (current && current.length + sentence.length > TARGET) {
        out.push(current);
        current = "";
      }
      current = current ? `${current} ${sentence}` : sentence;
    }
    if (current) out.push(current);
  }
  return out;
}

export function lessonPassages(
  title: string,
  markdown: string | undefined,
  sections: SectionLike[],
): Passage[] {
  const passages: Passage[] = [];
  chapterTexts(title, markdown, sections).forEach((chapter, index) => {
    // The chapter title goes in front of its first passage, so it can be found too
    let current = chapter.title;
    for (const unit of units(chapter.text)) {
      if (current.length > chapter.title.length && current.length + unit.length > TARGET) {
        passages.push({ chapter: index, chapterTitle: chapter.title, text: current });
        current = "";
      }
      current = current ? `${current}\n${unit}` : unit;
    }
    if (current) passages.push({ chapter: index, chapterTitle: chapter.title, text: current });
  });
  return passages;
}
