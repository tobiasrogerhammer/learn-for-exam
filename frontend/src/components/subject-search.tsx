"use client";

import { Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { categoryOf } from "@/lib/library";
import { searchSubject, type SearchHit } from "@/lib/storage";
import type { DocumentMeta } from "@/lib/types";

export type SearchJump = {
  documentId: string;
  chapter: number;
  /** What you searched for, marked in the chapter */
  query: string;
  /** The passage that matched, used to find the right spot in the chapter */
  passage: string;
  /** Changes on every click, so clicking the same hit again jumps again */
  nonce: number;
};

type Props = {
  subjectId: string;
  subjectName: string;
  documents: DocumentMeta[];
  onOpen: (jump: SearchJump) => void;
};

/** Results shown at first, and how many more each "Vis flere" adds */
const PAGE = 15;

/** What kind of document a result is from, shown first in the result */
const KIND_LABEL: Record<string, string> = {
  leksjon: "Leksjon",
  forelesning: "Forelesning",
  oppgave: "Oppgave",
  annet: "Annet",
};
/** Passages fetched at first; each chapter often has a few, so this fills a page */
const FIRST_LIMIT = 40;
/** The most the server fetches in one search */
const MAX_LIMIT = 160;

/** The words you typed, for marking them in results and in the text */
export function searchTerms(query: string): string[] {
  return [
    ...new Set(
      query
        .toLocaleLowerCase("nb")
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length >= 2),
    ),
  ];
}

/** Search in every lesson of a subject, with results that open the chapter */
export function SubjectSearch({ subjectId, subjectName, documents, onOpen }: Props) {
  const [query, setQuery] = useState("");
  // How many results to show and passages to fetch, for the words they were asked for
  const [paging, setPaging] = useState({ words: "", shown: PAGE, limit: FIRST_LIMIT });
  // Results belong to the words they were found for, so older ones are never shown
  const [found, setFound] = useState<{ words: string; limit: number; hits: SearchHit[] } | null>(null);
  const words = query.trim();
  const active = words.length >= 2;
  const page = paging.words === words ? paging : { words, shown: PAGE, limit: FIRST_LIMIT };
  const limit = page.limit;
  const hits = active && found?.words === words ? found.hits : null;
  const loading = active && hits === null;
  const loadingMore = active && hits !== null && found?.limit !== limit;
  // As many passages as asked for means there may be more
  const serverHasMore = !!found && found.words === words && found.hits.length >= found.limit && found.limit < MAX_LIMIT;

  // A search a moment after you stop typing, not on every key
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchSubject(subjectId, words, limit)
        .catch(() => [])
        .then((list) => {
          if (!cancelled) setFound({ words, limit, hits: list });
        });
    }, limit === FIRST_LIMIT ? 300 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [active, words, subjectId, limit]);

  const titles = useMemo(() => new Map(documents.map((d) => [d.id, d.title])), [documents]);
  const kinds = useMemo(() => new Map(documents.map((d) => [d.id, KIND_LABEL[categoryOf(d)]])), [documents]);
  const terms = useMemo(() => searchTerms(query), [query]);

  // One result per chapter, the best passage first
  const grouped = useMemo(() => {
    if (!hits) return [];
    const seen = new Set<string>();
    return hits
      .filter((h) => titles.has(h.documentKey))
      .filter((h) => {
        const id = `${h.documentKey}:${h.chapter}`;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
  }, [hits, titles]);
  const results = grouped.slice(0, page.shown);
  const canShowMore = grouped.length > page.shown || serverHasMore;

  const showMore = () => {
    const shown = page.shown + PAGE;
    // Fetch more passages when those we have cannot fill the next page
    const next = grouped.length < shown && serverHasMore ? Math.min(limit * 2, MAX_LIMIT) : limit;
    setPaging({ words, shown, limit: next });
  };

  const clear = () => setQuery("");

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") clear();
          }}
          placeholder={`Søk etter ord eller temaer i ${subjectName}`}
          aria-label={`Søk i ${subjectName}`}
          className="w-full rounded-md border border-border bg-card/80 py-2.5 pr-10 pl-9 text-sm shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={clear}
            aria-label="Tøm søket"
            className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      {hits !== null || loading ? (
        <div className="rounded-md border border-border/70 bg-card/80 shadow-sm" aria-live="polite">
          {loading ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">Søker …</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">Fant ingenting om «{query.trim()}».</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {results.map((hit) => (
                <li key={`${hit.documentKey}:${hit.chapter}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onOpen({
                        documentId: hit.documentKey,
                        chapter: hit.chapter,
                        query: query.trim(),
                        passage: hit.text,
                        nonce: Date.now(),
                      });
                      clear();
                    }}
                    className="flex w-full flex-col gap-1 px-4 py-3 text-left transition hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                  >
                    <span className="text-xs text-muted-foreground">
                      <span className="mr-1.5 rounded-sm bg-muted px-1.5 py-0.5 font-medium text-foreground/80">
                        {kinds.get(hit.documentKey)}
                      </span>
                      {titles.get(hit.documentKey)}
                      {" · "}
                      {/^\d/.test(hit.chapterTitle) ? hit.chapterTitle : `${hit.chapter + 1}. ${hit.chapterTitle}`}
                    </span>
                    <span className="line-clamp-2 text-sm leading-relaxed">
                      <Marked text={snippet(hit.text, terms)} terms={terms} />
                    </span>
                  </button>
                </li>
              ))}
              {canShowMore ? (
                <li>
                  <button
                    type="button"
                    onClick={showMore}
                    disabled={loadingMore}
                    className="w-full px-4 py-2.5 text-sm font-medium text-primary transition hover:bg-muted/50 disabled:text-muted-foreground"
                  >
                    {loadingMore ? "Henter flere …" : "Vis flere"}
                  </button>
                </li>
              ) : null}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** The part of a passage around the first word you searched for */
function snippet(text: string, terms: string[]): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const lower = flat.toLocaleLowerCase("nb");
  const found = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0);
  const at = found.length ? Math.min(...found) : 0;
  if (at < 60) return flat;
  const start = flat.lastIndexOf(" ", at - 50);
  return `… ${flat.slice(start + 1)}`;
}

function Marked({ text, terms }: { text: string; terms: string[] }) {
  if (terms.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "giu");
  return (
    <>
      {text.split(pattern).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-sm bg-amber-200/70 px-0.5 text-inherit dark:bg-amber-400/30">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}
