"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowRight,
  BookText,
  Calculator,
  Check,
  EyeOff,
  Gamepad2,
  Highlighter,
  Keyboard,
  Layers,
  Link2,
  ListChecks,
  Lock,
  MessageSquareText,
  NotebookPen,
  RotateCcw,
  X,
} from "lucide-react";
import { AudioPlayer } from "@/components/audio-player";
import { FlashcardsView } from "@/components/flashcards-view";
import { KahootView } from "@/components/kahoot-view";
import { MatchView } from "@/components/match-view";
import { QuizView } from "@/components/quiz-view";
import { footnoteLabels, markdownComponents } from "@/components/read-view";
import { RecallView } from "@/components/recall-view";
import { ToolsView } from "@/components/tools-view";
import { TypingView } from "@/components/typing-view";
import { Button } from "@/components/ui/button";
import {
  addHighlight,
  alignAudio,
  getLessonProgress,
  lessonChapters,
  lessonFrontMatter,
  resetLessonProgress,
  saveLessonProgress,
  type Chapter,
  type Highlight as Marking,
  type LessonProgress,
} from "@/lib/lesson-flow";
import {
  buildTimedSentencesFromChunks,
  chapterStartBySectionId,
  toTimedChunkInputs,
} from "@/lib/sentences";
import { chunkSections } from "@/lib/structure";
import type { LibraryItem, StudySet, SubjectTool } from "@/lib/types";
import { searchTerms, type SearchJump } from "@/components/subject-search";

type Props = {
  item: LibraryItem;
  studySet?: StudySet;
  /** The subject's own exercises, such as Debet og kredit */
  tools: SubjectTool[];
  /** A search result to open: the chapter, with what you searched for marked */
  jump?: SearchJump | null;
};

type Step = { kind: "chapter"; index: number } | { kind: "summary" } | { kind: "practice" };

const PRACTICE = [
  { id: "quiz", label: "Quiz", icon: ListChecks },
  { id: "recall", label: "Gjenkalling", icon: MessageSquareText },
  { id: "match", label: "Koble sammen", icon: Link2 },
  { id: "kahoot", label: "Kahoot", icon: Gamepad2 },
  { id: "flashcards", label: "Flashcards", icon: Layers },
  { id: "typing", label: "Skriv svaret", icon: Keyboard },
] as const;

type PracticeId = (typeof PRACTICE)[number]["id"] | "tools";

const fieldClass =
  "w-full rounded-md border border-border bg-background px-3 py-2.5 font-[family-name:var(--font-reading)] text-[17px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

/**
 * One lesson, worked through in a fixed order: read or listen to a chapter and
 * mark what matters, write notes from the markings with the text hidden, and
 * after the last chapter sum up the lesson before practising.
 * Mount with key={item.id}.
 */
export function LessonFlow({ item, studySet, tools, jump }: Props) {
  const chapters = useMemo(() => lessonChapters(item), [item]);
  const [progress, setProgress] = useState<LessonProgress>(() =>
    getLessonProgress(item.id, lessonFrontMatter(item)),
  );
  const saveTimer = useRef<number | null>(null);
  const latest = useRef(progress);

  // Notes are saved a moment after you stop typing, and right away when you move on
  const update = (fn: (p: LessonProgress) => LessonProgress, now = false) => {
    const next = fn(latest.current);
    latest.current = next;
    setProgress(next);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    if (now) saveLessonProgress(item.id, next);
    else saveTimer.current = window.setTimeout(() => saveLessonProgress(item.id, latest.current), 700);
  };

  useEffect(
    () => () => {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
        saveLessonProgress(item.id, latest.current);
      }
    },
    [item.id],
  );

  const firstOpen = chapters.findIndex((_, i) => !progress.done.includes(i));
  const allDone = chapters.length > 0 && firstOpen < 0;
  const current: Step = !allDone
    ? { kind: "chapter", index: Math.max(firstOpen, 0) }
    : progress.summaryDone
      ? { kind: "practice" }
      : { kind: "summary" };
  const jumpChapter = jump ? Math.min(Math.max(jump.chapter, 0), Math.max(chapters.length - 1, 0)) : null;
  const [viewing, setViewing] = useState<Step | null>(() =>
    jumpChapter !== null ? { kind: "chapter", index: jumpChapter } : null,
  );
  // A chapter opened from search shows its text, even when it is waiting for your notes
  const [peek, setPeek] = useState<number | null>(jumpChapter);
  const step = viewing ?? current;

  // A new search result while the lesson is already open
  const lastJump = useRef(jump?.nonce);
  useEffect(() => {
    if (!jump || jumpChapter === null || jump.nonce === lastJump.current) return;
    lastJump.current = jump.nonce;
    setViewing({ kind: "chapter", index: jumpChapter });
    setPeek(jumpChapter);
  }, [jump, jumpChapter]);

  const chapterAudio = useChapterAudio(item, chapters);

  const go = (next: Step | null) => {
    setViewing(next);
    setPeek(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (chapters.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border/80 px-6 py-10 text-center text-sm text-muted-foreground">
        Dette dokumentet har ingen tekst å gå gjennom.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Stepper
        chapters={chapters}
        progress={progress}
        step={step}
        allDone={allDone}
        onGo={(s) => go(sameStep(s, current) ? null : s)}
        onReset={() => {
          if (!window.confirm("Starte leksjonen på nytt? Markeringene, notatene og oppsummeringen din slettes.")) return;
          if (saveTimer.current) window.clearTimeout(saveTimer.current);
          const empty = resetLessonProgress(item.id);
          latest.current = empty;
          setProgress(empty);
          go(null);
        }}
      />

      {step.kind === "chapter" ? (
        progress.read.includes(step.index) && !progress.done.includes(step.index) && peek !== step.index ? (
          <ChapterNotes
            key={`notes-${step.index}`}
            chapter={chapters[step.index]}
            number={step.index + 1}
            markings={progress.highlights[step.index] ?? []}
            notes={progress.notes[step.index] ?? ""}
            // The button leads to the summary only when this is the last unfinished chapter
            isLast={chapters.every((_, i) => i === step.index || progress.done.includes(i))}
            onNotes={(text) => update((p) => ({ ...p, notes: { ...p.notes, [step.index]: text } }))}
            onDone={() => {
              update((p) => ({ ...p, done: [...new Set([...p.done, step.index])] }), true);
              // Carry on with the next chapter you haven't finished, after this one if there is one
              const left = chapters.map((_, i) => i).filter((i) => !latest.current.done.includes(i));
              const next = left.find((i) => i > step.index) ?? left[0];
              go(next === undefined ? null : { kind: "chapter", index: next });
            }}
            // Back to reading and marking; what you have written so far is kept
            onBackToText={() =>
              update((p) => ({ ...p, read: p.read.filter((i) => i !== step.index) }), true)
            }
          />
        ) : (
          <ChapterReader
            key={`read-${step.index}`}
            chapter={chapters[step.index]}
            number={step.index + 1}
            total={chapters.length}
            audioSrc={item.audiobook?.url ?? null}
            audioRange={chapterAudio?.[step.index] ?? null}
            hasAudiobook={!!item.audiobook?.url}
            markings={progress.highlights[step.index] ?? []}
            onMarkings={(list) =>
              update((p) => ({ ...p, highlights: { ...p.highlights, [step.index]: list } }), true)
            }
            find={peek === step.index && jump ? jump : undefined}
            onDone={() => {
              setPeek(null);
              update((p) => ({ ...p, read: [...new Set([...p.read, step.index])] }), true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            // A finished chapter is shown again, with your notes under the text
            review={
              progress.done.includes(step.index)
                ? {
                    notes: progress.notes[step.index] ?? "",
                    onNotes: (text) => update((p) => ({ ...p, notes: { ...p.notes, [step.index]: text } })),
                    onBack: () => go(null),
                  }
                : undefined
            }
          />
        )
      ) : null}

      {step.kind === "summary" ? (
        <SummaryStep
          title={item.title}
          chapters={chapters}
          progress={progress}
          onSummary={(text) => update((p) => ({ ...p, summary: text }))}
          onDone={() => {
            update((p) => ({ ...p, summaryDone: true }), true);
            go(null);
          }}
          revisiting={progress.summaryDone}
          onBack={() => go(null)}
        />
      ) : null}

      {step.kind === "practice" ? (
        <PracticeStep item={item} studySet={studySet} tools={tools} />
      ) : null}
    </div>
  );
}

function sameStep(a: Step, b: Step) {
  return a.kind === b.kind && (a.kind !== "chapter" || (b.kind === "chapter" && a.index === b.index));
}

/** Where each chapter's part of the audiobook starts and ends, or null when it has none */
function useChapterAudio(item: LibraryItem, chapters: Chapter[]) {
  return useMemo(() => {
    const audio = item.audiobook?.url ? item.audiobook : null;
    if (!audio) return null;
    const sections = item.script?.sections ?? item.document.sections;
    const timed = buildTimedSentencesFromChunks(
      toTimedChunkInputs(
        chunkSections(sections),
        audio.chunks.map((c) => ({ id: c.id, duration_sec: c.durationSec })),
      ),
      audio.durationSec,
    );
    const starts = chapterStartBySectionId(timed);
    const groups = alignAudio(chapters, sections);
    return groups.map((ids, i) => {
      const start = ids.length ? starts[ids[0]] : undefined;
      if (start === undefined) return null;
      const next = groups.slice(i + 1).find((g) => g.length && starts[g[0]] !== undefined);
      return { start, end: next ? starts[next[0]] : audio.durationSec };
    });
  }, [item, chapters]);
}

/** With more chapters than this, only the ones around where you are get their own button */
const COMPACT_FROM = 12;

/**
 * The chapter numbers to show: the first and last, a few on each side of the
 * one you are in, and "gap" where the rest are folded away.
 */
function visibleChapters(total: number, at: number): (number | "gap")[] {
  if (total <= COMPACT_FROM) return Array.from({ length: total }, (_, i) => i);
  const keep = new Set([0, total - 1]);
  const from = Math.min(Math.max(at - 2, 1), total - 6);
  for (let i = from; i < from + 5; i++) keep.add(i);
  const out: (number | "gap")[] = [];
  for (let i = 0; i < total; i++) {
    if (keep.has(i)) out.push(i);
    else if (out[out.length - 1] !== "gap") out.push("gap");
  }
  return out;
}

function Stepper({
  chapters,
  progress,
  step,
  allDone,
  onGo,
  onReset,
}: {
  chapters: Chapter[];
  progress: LessonProgress;
  step: Step;
  allDone: boolean;
  onGo: (step: Step) => void;
  onReset: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const doneCount = progress.done.length;
  const at =
    step.kind === "chapter"
      ? step.index
      : Math.max(
          0,
          chapters.findIndex((_, i) => !progress.done.includes(i)),
        );
  const shown = showAll ? chapters.map((_, i) => i) : visibleChapters(chapters.length, at);

  const pill = (active: boolean, done: boolean, locked: boolean) =>
    `flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full border px-2 text-xs font-semibold tabular-nums transition ${
      active
        ? "border-primary bg-primary text-primary-foreground shadow-sm"
        : done
          ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
          : locked
            ? "border-border/60 bg-muted/40 text-muted-foreground/60"
            : "border-border bg-card text-foreground hover:border-primary/50"
    }`;

  const heading =
    step.kind === "chapter"
      ? // Many chapter titles carry their own number, like "1.3 Balansen"
        /^\d/.test(chapters[step.index].title)
        ? chapters[step.index].title
        : `${step.index + 1}. ${chapters[step.index].title}`
      : step.kind === "summary"
        ? "Oppsummering"
        : "Øving";

  return (
    <nav aria-label="Kapitler i leksjonen" className="rounded-md border border-border/70 bg-card/80 px-4 py-3 shadow-sm">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium" title={heading}>
          {heading}
        </p>
        <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {doneCount} av {chapters.length} ferdige
          </span>
          {doneCount > 0 || progress.read.length > 0 ? (
            <button type="button" onClick={onReset} className="flex items-center gap-1 hover:text-foreground">
              <RotateCcw className="size-3" />
              Start på nytt
            </button>
          ) : null}
        </div>
      </div>

      <ol className="flex flex-wrap items-center gap-1.5">
        {shown.map((i, n) => {
          if (i === "gap") {
            return (
              <li key={`gap-${n}`}>
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  title="Vis alle kapitlene"
                  className="flex h-8 min-w-8 items-center justify-center rounded-full px-1 text-sm text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                >
                  …
                </button>
              </li>
            );
          }
          const c = chapters[i];
          const done = progress.done.includes(i);
          const started = !done && progress.read.includes(i);
          const active = step.kind === "chapter" && step.index === i;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onGo({ kind: "chapter", index: i })}
                title={`${i + 1}. ${c.title}${done ? " (ferdig)" : started ? " (notater gjenstår)" : ""}`}
                aria-current={active ? "step" : undefined}
                className={`${pill(active, done, false)} ${started && !active ? "border-dashed border-primary/60" : ""}`}
              >
                {done && !active ? <Check className="size-3.5" /> : i + 1}
              </button>
            </li>
          );
        })}
        {showAll && chapters.length > COMPACT_FROM ? (
          <li>
            <button
              type="button"
              onClick={() => setShowAll(false)}
              className="h-8 rounded-full px-2 text-xs text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            >
              Vis færre
            </button>
          </li>
        ) : null}
        <li aria-hidden className="mx-1 h-px w-4 bg-border" />
        <li>
          <button
            type="button"
            disabled={!allDone}
            onClick={() => onGo({ kind: "summary" })}
            aria-current={step.kind === "summary" ? "step" : undefined}
            title={allDone ? "Oppsummering" : "Åpnes når alle kapitlene er ferdige"}
            className={`${pill(step.kind === "summary", progress.summaryDone, !allDone)} gap-1.5 px-3`}
          >
            {allDone ? <NotebookPen className="size-3.5" /> : <Lock className="size-3" />}
            Oppsummering
          </button>
        </li>
        <li>
          <button
            type="button"
            onClick={() => onGo({ kind: "practice" })}
            aria-current={step.kind === "practice" ? "step" : undefined}
            className={`${pill(step.kind === "practice", false, false)} gap-1.5 px-3`}
          >
            <Layers className="size-3.5" />
            Øving
          </button>
        </li>
      </ol>
    </nav>
  );
}

/** Text offset of a point inside the container, counted the way Range.toString counts */
function offsetIn(container: Node, node: Node, offset: number) {
  const range = document.createRange();
  range.selectNodeContents(container);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** A DOM range for a text offset span inside the container */
function rangeFor(container: Node, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let pos = 0;
  let started = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const len = node.textContent?.length ?? 0;
    if (!started && start <= pos + len) {
      range.setStart(node, Math.max(0, start - pos));
      started = true;
    }
    if (started && end <= pos + len) {
      range.setEnd(node, Math.max(0, end - pos));
      return range;
    }
    pos += len;
  }
  return null;
}

const HIGHLIGHT_NAME = "leksjon-markering";
const SEARCH_HIGHLIGHT = "sok-treff";

type Toolbar =
  | { kind: "add"; start: number; end: number; x: number; y: number }
  | { kind: "remove"; index: number; x: number; y: number };

function ChapterReader({
  chapter,
  number,
  total,
  audioSrc,
  audioRange,
  hasAudiobook,
  markings,
  onMarkings,
  onDone,
  review,
  find,
}: {
  chapter: Chapter;
  number: number;
  total: number;
  audioSrc: string | null;
  audioRange: { start: number; end: number } | null;
  hasAudiobook: boolean;
  markings: Marking[];
  onMarkings: (list: Marking[]) => void;
  onDone: () => void;
  /** Set when the chapter is finished: no hiding, and your notes are shown to read and extend */
  review?: { notes: string; onNotes: (text: string) => void; onBack: () => void };
  /** A search result: the words are marked and the passage scrolled into view */
  find?: SearchJump;
}) {
  const textRef = useRef<HTMLDivElement>(null);
  const [toolbar, setToolbar] = useState<Toolbar | null>(null);
  const [supported] = useState(() => typeof CSS !== "undefined" && "highlights" in CSS);
  // Marking and the toolbar re-render often; the text itself only changes with the chapter
  const renderedText = useMemo(
    () => (
      <Markdown remarkPlugins={[remarkGfm]} remarkRehypeOptions={footnoteLabels} components={markdownComponents}>
        {chapter.body}
      </Markdown>
    ),
    [chapter.body],
  );

  // The paragraphs of the rendered text, read once the chapter is on screen
  const [blocks, setBlocks] = useState<HTMLElement[]>([]);
  const setTextElement = useCallback((el: HTMLDivElement | null) => {
    textRef.current = el;
    if (!el) return;
    setBlocks(
      [...el.querySelectorAll<HTMLElement>("p, li, h3, h4, h5, blockquote, tr")].filter(
        (block) => !block.querySelector("p, li, blockquote, tr") && (block.textContent ?? "").trim().length > 0,
      ),
    );
  }, []);

  // Paint the markings over the rendered text without touching the Markdown
  useEffect(() => {
    const container = textRef.current;
    if (!container || !supported) return;
    const ranges = markings
      .map((m) => rangeFor(container, m.start, m.end))
      .filter((r): r is Range => r !== null);
    CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
    return () => {
      CSS.highlights.delete(HIGHLIGHT_NAME);
    };
  }, [markings, supported, chapter.body]);

  // Mark what you searched for and scroll to the paragraph the result came from
  useEffect(() => {
    const container = textRef.current;
    if (!find || !container || blocks.length === 0) return;
    const terms = searchTerms(find.query);
    if (terms.length === 0) return;
    const ranges: Range[] = [];
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? "").toLocaleLowerCase("nb");
      for (const term of terms) {
        for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + term.length)) {
          const range = document.createRange();
          range.setStart(node, at);
          range.setEnd(node, at + term.length);
          ranges.push(range);
        }
      }
    }
    // The paragraph with your words that shares the most words with the matching passage
    const passageWords = new Set(
      find.passage
        .toLocaleLowerCase("nb")
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length >= 4),
    );
    let best: HTMLElement | null = null;
    let bestScore = -1;
    for (const block of blocks) {
      const text = (block.textContent ?? "").toLocaleLowerCase("nb");
      if (!terms.some((t) => text.includes(t))) continue;
      const words = text.split(/[^\p{L}\p{N}]+/u);
      const score = words.filter((w) => passageWords.has(w)).length;
      if (score > bestScore) {
        best = block;
        bestScore = score;
      }
    }
    const target = best;
    const timer = window.setTimeout(() => target?.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
    target?.classList.add("sok-treff-avsnitt");
    if (supported) CSS.highlights.set(SEARCH_HIGHLIGHT, new Highlight(...ranges));
    return () => {
      window.clearTimeout(timer);
      target?.classList.remove("sok-treff-avsnitt");
      if (supported) CSS.highlights.delete(SEARCH_HIGHLIGHT);
    };
  }, [find, blocks, supported]);

  // Selecting text offers to mark it; tapping a marking offers to remove it
  useEffect(() => {
    const check = () => {
      const container = textRef.current;
      const selection = window.getSelection();
      if (!container || !selection || selection.rangeCount === 0) {
        setToolbar(null);
        return;
      }
      const range = selection.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setToolbar(null);
        return;
      }
      const start = offsetIn(container, range.startContainer, range.startOffset);
      const rect = range.getBoundingClientRect();
      if (!selection.isCollapsed) {
        const end = offsetIn(container, range.endContainer, range.endOffset);
        if (range.toString().trim().length < 2) return setToolbar(null);
        setToolbar({ kind: "add", start, end, x: rect.left + rect.width / 2, y: rect.top });
        return;
      }
      const index = markings.findIndex((m) => start >= m.start && start <= m.end);
      setToolbar(index >= 0 ? { kind: "remove", index, x: rect.left, y: rect.top } : null);
    };
    document.addEventListener("selectionchange", check);
    window.addEventListener("scroll", check, { passive: true });
    return () => {
      document.removeEventListener("selectionchange", check);
      window.removeEventListener("scroll", check);
    };
  }, [markings]);

  const fullText = () => textRef.current?.textContent ?? "";

  const mark = () => {
    if (toolbar?.kind !== "add") return;
    onMarkings(addHighlight(markings, { start: toolbar.start, end: toolbar.end, text: "" }, fullText()));
    window.getSelection()?.removeAllRanges();
    setToolbar(null);
  };

  const unmark = (index: number) => {
    onMarkings(markings.filter((_, i) => i !== index));
    window.getSelection()?.removeAllRanges();
    setToolbar(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {audioSrc && audioRange ? (
        <AudioPlayer
          src={audioSrc}
          title={`Lydbok: ${chapter.title}`}
          startAt={audioRange.start}
          endAt={audioRange.end}
          chapterStarts={[audioRange.start]}
        />
      ) : hasAudiobook ? (
        <p className="rounded-md border border-border/70 bg-card/70 px-4 py-2.5 text-sm text-muted-foreground">
          Lydboken har ingen egen del for dette kapitlet. Les teksten i stedet.
        </p>
      ) : null}

      <article className="rounded-md border border-border/70 bg-card/90 px-5 py-6 shadow-sm sm:px-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Kapittel {number} av {total}
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-reading)] text-3xl leading-tight">{chapter.title}</h2>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          {review ? <Check className="size-3.5" /> : <Highlighter className="size-3.5" />}
          {review
            ? "Kapitlet er ferdig. Les det igjen, juster markeringene og utvid notatene nederst."
            : "Merk teksten som er viktig. Når du er ferdig, skjules kapitlet, og du ser bare det du har markert."}
        </p>
        {chapter.preface ? (
          <details open className="mt-5 max-w-3xl rounded-md border border-border/60 bg-muted/30 text-sm text-muted-foreground">
            <summary className="cursor-pointer px-3 py-2 font-medium">Forside, resymé og innhold</summary>
            <div className="space-y-2 border-t border-border/60 px-3 py-2 whitespace-pre-line">{chapter.preface}</div>
          </details>
        ) : null}
        <div
          ref={setTextElement}
          className="mt-5 max-w-3xl font-[family-name:var(--font-reading)] text-[17px] leading-relaxed text-foreground/90"
        >
          {renderedText}
        </div>
      </article>

      {toolbar ? (
        <div
          className="fixed z-30 -translate-x-1/2 -translate-y-full pb-2"
          style={{ left: Math.min(Math.max(toolbar.x, 80), window.innerWidth - 80), top: toolbar.y }}
        >
          <Button
            type="button"
            size="sm"
            variant={toolbar.kind === "add" ? "default" : "outline"}
            className="shadow-md"
            // Keep the selection when the button is pressed
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => (toolbar.kind === "add" ? mark() : unmark(toolbar.index))}
          >
            {toolbar.kind === "add" ? <Highlighter className="size-3.5" /> : <X className="size-3.5" />}
            {toolbar.kind === "add" ? "Marker" : "Fjern markering"}
          </Button>
        </div>
      ) : null}

      <section className="rounded-md border border-border/70 bg-card/80 p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium">
            {markings.length
              ? `${markings.length} ${markings.length === 1 ? "markering" : "markeringer"} i dette kapitlet`
              : "Du har ikke markert noe ennå"}
          </p>
          {review ? null : (
          <Button
            type="button"
            onClick={() => {
              if (
                markings.length === 0 &&
                !window.confirm("Du har ikke markert noe. Gå videre uten markeringer?")
              ) {
                return;
              }
              onDone();
            }}
          >
            <EyeOff className="size-3.5" />
            Ferdig med kapitlet
          </Button>
          )}
        </div>
        {markings.length ? (
          <ul className="mt-3 space-y-1.5">
            {markings.map((m, i) => (
              <li key={`${m.start}-${m.end}`} className="flex items-start gap-2 text-sm">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber-400" aria-hidden />
                <span className="line-clamp-2 min-w-0 flex-1 text-foreground/85">{m.text}</span>
                <button
                  type="button"
                  onClick={() => unmark(i)}
                  className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Fjern markeringen"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {!supported ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Nettleseren din viser ikke markeringene i teksten, men de lagres i listen her.
          </p>
        ) : null}
      </section>

      {review ? (
        <section className="rounded-md border border-border/70 bg-card/90 px-5 py-5 shadow-sm sm:px-8">
          <label htmlFor="kapittel-notater" className="text-sm font-medium">
            Notatene dine
          </label>
          <textarea
            id="kapittel-notater"
            value={review.notes}
            onChange={(e) => review.onNotes(e.target.value)}
            rows={10}
            className={`${fieldClass} mt-3`}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs tabular-nums text-muted-foreground">
              {review.notes.split(/\s+/).filter(Boolean).length} ord
            </span>
            <Button type="button" variant="outline" onClick={review.onBack}>
              Tilbake til der du var
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function MarkingList({ markings }: { markings: Marking[] }) {
  if (markings.length === 0) {
    return <p className="text-sm text-muted-foreground">Du markerte ingenting i dette kapitlet.</p>;
  }
  return (
    <ul className="space-y-2">
      {markings.map((m) => (
        <li
          key={`${m.start}-${m.end}`}
          className="rounded-md border-l-4 border-amber-400 bg-amber-50/70 px-3 py-2 font-[family-name:var(--font-reading)] text-[16px] leading-relaxed"
        >
          {m.text}
        </li>
      ))}
    </ul>
  );
}

function ChapterNotes({
  chapter,
  number,
  markings,
  notes,
  isLast,
  onNotes,
  onDone,
  onBackToText,
}: {
  chapter: Chapter;
  number: number;
  markings: Marking[];
  notes: string;
  isLast: boolean;
  onNotes: (text: string) => void;
  onDone: () => void;
  onBackToText: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-md border border-border/70 bg-card/90 px-5 py-5 shadow-sm sm:px-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Kapittel {number} · notater
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-reading)] text-2xl leading-tight">{chapter.title}</h2>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <EyeOff className="size-3.5" />
          Teksten er skjult. Dette er det du markerte:
        </p>
        <div className="mt-4">
          <MarkingList markings={markings} />
        </div>
      </section>

      <section className="rounded-md border border-border/70 bg-card/90 px-5 py-5 shadow-sm sm:px-8">
        <label htmlFor="kapittel-notater" className="text-sm font-medium">
          Notatene dine
        </label>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Skriv så utfyllende du klarer, med egne ord. Forklar begrepene, hvorfor de henger sammen og
          eksemplene du husker.
        </p>
        <textarea
          id="kapittel-notater"
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          rows={12}
          placeholder="Hva handlet kapitlet om?"
          className={`${fieldClass} mt-3`}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-muted-foreground">
            {notes.split(/\s+/).filter(Boolean).length} ord · notatene lagres hvis du går tilbake til teksten
          </span>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onBackToText}>
              <BookText className="size-3.5" />
              Tilbake til teksten
            </Button>
            <Button type="button" disabled={notes.trim().length === 0} onClick={onDone}>
              {isLast ? "Gå til oppsummeringen" : "Neste kapittel"}
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function SummaryStep({
  title,
  chapters,
  progress,
  revisiting,
  onSummary,
  onDone,
  onBack,
}: {
  title: string;
  chapters: Chapter[];
  progress: LessonProgress;
  revisiting: boolean;
  onSummary: (text: string) => void;
  onDone: () => void;
  onBack: () => void;
}) {
  const [showNotes, setShowNotes] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-md border border-border/70 bg-card/90 px-5 py-5 shadow-sm sm:px-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Oppsummering
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-reading)] text-2xl leading-tight">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Skriv din egen oppsummering av hele leksjonen. Prøv først uten å se på notatene: hva er de
          viktigste poengene, og hvordan henger kapitlene sammen?
        </p>
        <textarea
          value={progress.summary}
          onChange={(e) => onSummary(e.target.value)}
          rows={14}
          placeholder="Leksjonen handler om …"
          aria-label="Oppsummeringen din"
          className={`${fieldClass} mt-4`}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <BookText className="size-3.5" />
            {showNotes ? "Skjul notatene mine" : "Vis notatene mine"}
          </button>
          {revisiting ? (
            <Button type="button" variant="outline" onClick={onBack}>
              Tilbake til øvingen
              <ArrowRight className="size-3.5" />
            </Button>
          ) : (
            <Button type="button" disabled={progress.summary.trim().length === 0} onClick={onDone}>
              Ferdig, gå til øving
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </div>
      </section>

      {showNotes ? (
        <section className="flex flex-col gap-3">
          {chapters.map((c, i) => (
            <div key={c.id} className="rounded-md border border-border/70 bg-card/80 px-5 py-4 shadow-sm">
              <p className="font-medium">
                {i + 1}. {c.title}
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-foreground/85">
                {progress.notes[i]?.trim() || "Ingen notater."}
              </p>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function PracticeStep({
  item,
  studySet,
  tools,
}: {
  item: LibraryItem;
  studySet?: StudySet;
  tools: SubjectTool[];
}) {
  const options = [
    ...(studySet ? PRACTICE : []),
    ...(tools.length
      ? [{ id: "tools" as const, label: tools.length === 1 ? tools[0].title : "Øvinger", icon: Calculator }]
      : []),
  ];
  const [active, setActive] = useState<PracticeId | null>(options[0]?.id ?? null);

  if (options.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border/80 px-6 py-10 text-center text-sm text-muted-foreground">
        Det finnes ingen øvingssett for denne leksjonen ennå.
      </p>
    );
  }

  const sets = studySet ? [studySet] : [];
  const key = `${item.id}:${active}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Øvingsmetode">
        {options.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={active === id}
            onClick={() => setActive(id)}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition ${
              active === id
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border/70 bg-card/80 text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>
      {active === "quiz" ? <QuizView key={key} sets={sets} /> : null}
      {active === "recall" ? <RecallView key={key} sets={sets} /> : null}
      {active === "match" ? <MatchView key={key} sets={sets} /> : null}
      {active === "kahoot" ? <KahootView key={key} sets={sets} /> : null}
      {active === "flashcards" ? <FlashcardsView key={key} sets={sets} /> : null}
      {active === "typing" ? <TypingView key={key} sets={sets} /> : null}
      {active === "tools" ? <ToolsView tools={tools} /> : null}
    </div>
  );
}
