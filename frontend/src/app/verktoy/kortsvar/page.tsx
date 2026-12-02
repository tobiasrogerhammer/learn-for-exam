"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, Lightbulb, RotateCcw, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { coveredPoints, KORTSVAR, KORTSVAR_GROUPS, wordCount, type KortsvarQuestion } from "@/lib/kortsvar";
import { shuffle } from "@/lib/study";

const STORAGE_KEY = "exphil-kortsvar-v1";

type Saved = {
  answers: Record<string, string>;
  /** Key points you have, by index: found in your text or marked by you */
  marks: Record<string, number[]>;
};

const EMPTY: Saved = { answers: {}, marks: {} };

/**
 * What you have written, kept in this browser. Read once on first use and
 * shared through useSyncExternalStore, so the server renders the empty state
 * and the browser fills it in without a mismatch.
 */
let current: Saved | null = null;
const listeners = new Set<() => void>();

function snapshot(): Saved {
  if (current) return current;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    current = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    current = EMPTY;
  }
  return current!;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function save(fn: (s: Saved) => Saved) {
  current = fn(snapshot());
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Private windows can block storage; the answers then last until reload
  }
  listeners.forEach((l) => l());
}

/** Short-answer practice for ex.phil.: the study questions, shown in the subject's Øvinger tab */
export default function KortsvarPage() {
  const saved = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const [group, setGroup] = useState<string | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [currentId, setCurrentId] = useState(KORTSVAR[0].id);
  const update = save;

  const list = useMemo(() => {
    const inGroup = KORTSVAR.filter((q) => !group || q.group === group);
    if (!order) return inGroup;
    const byId = new Map(inGroup.map((q) => [q.id, q]));
    return order.map((id) => byId.get(id)).filter((q): q is KortsvarQuestion => !!q);
  }, [group, order]);

  const index = Math.max(0, list.findIndex((q) => q.id === currentId));
  const question = list[index] ?? list[0];
  const checkedCount = KORTSVAR.filter((q) => saved.marks[q.id]).length;

  const chooseGroup = (g: string | null) => {
    setGroup(g);
    setOrder(null);
    const first = KORTSVAR.find((q) => !g || q.group === g);
    if (first) setCurrentId(first.id);
  };

  const mix = () => {
    const ids = shuffle(KORTSVAR.filter((q) => !group || q.group === group).map((q) => q.id));
    setOrder(ids);
    setCurrentId(ids[0]);
  };

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-4 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-reading)] text-2xl">Kortsvar</h1>
          <p className="text-sm text-muted-foreground">
            De {KORTSVAR.length} studiespørsmålene fra emnesiden. Skriv et kort svar, og se hvilke nøkkelpunkter du fikk med.
          </p>
        </div>
        <p className="text-sm tabular-nums text-muted-foreground">
          {checkedCount} av {KORTSVAR.length} sjekket
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[null, ...KORTSVAR_GROUPS].map((g) => (
          <button
            key={g ?? "alle"}
            type="button"
            aria-pressed={group === g}
            onClick={() => chooseGroup(g)}
            className={`rounded-full border px-3 py-1 text-sm transition ${
              group === g
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border/70 bg-background/60 text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            }`}
          >
            {g ?? "Alle"}
          </button>
        ))}
        <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={order ? () => setOrder(null) : mix}>
          <Shuffle className="size-3.5" />
          {order ? "Vanlig rekkefølge" : "Tilfeldig rekkefølge"}
        </Button>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <QuestionList list={list} currentId={question.id} saved={saved} onPick={setCurrentId} sorted={!order} />
        <QuestionCard
          key={question.id}
          question={question}
          number={index + 1}
          total={list.length}
          answer={saved.answers[question.id] ?? ""}
          marks={saved.marks[question.id]}
          onAnswer={(text) => update((s) => ({ ...s, answers: { ...s.answers, [question.id]: text } }))}
          onMarks={(marks) =>
            update((s) => {
              const next = { ...s.marks };
              if (marks) next[question.id] = marks;
              else delete next[question.id];
              return { ...s, marks: next };
            })
          }
          onPrev={index > 0 ? () => setCurrentId(list[index - 1].id) : undefined}
          onNext={index < list.length - 1 ? () => setCurrentId(list[index + 1].id) : undefined}
        />
      </div>
    </main>
  );
}

function scoreStyle(have: number, of: number) {
  const share = have / of;
  if (share >= 0.75) return "bg-teal-600";
  if (share >= 0.4) return "bg-amber-500";
  return "bg-rose-500";
}

function QuestionList({
  list,
  currentId,
  saved,
  onPick,
  sorted,
}: {
  list: KortsvarQuestion[];
  currentId: string;
  saved: Saved;
  onPick: (id: string) => void;
  sorted: boolean;
}) {
  return (
    <nav
      aria-label="Spørsmål"
      className="max-h-[calc(100vh-12rem)] overflow-y-auto rounded-md border border-border/70 bg-card/80 p-2 text-sm shadow-sm max-lg:max-h-56"
    >
      <ol className="space-y-0.5">
        {list.map((q, i) => {
          const marks = saved.marks[q.id];
          const newSection = sorted && (i === 0 || list[i - 1].section !== q.section);
          return (
            <li key={q.id}>
              {newSection ? (
                <p className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground first:pt-1">
                  {q.section === q.group ? q.group : `${q.group} · ${q.section}`}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => onPick(q.id)}
                aria-current={q.id === currentId ? "true" : undefined}
                className={`flex w-full items-start gap-2 rounded-sm px-2 py-1.5 text-left transition ${
                  q.id === currentId ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                }`}
              >
                <span
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${
                    marks ? scoreStyle(marks.length, q.points.length) : saved.answers[q.id]?.trim() ? "bg-sky-400" : "bg-border"
                  }`}
                  aria-hidden
                />
                <span className="line-clamp-2 leading-snug">{q.question}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function QuestionCard({
  question,
  number,
  total,
  answer,
  marks,
  onAnswer,
  onMarks,
  onPrev,
  onNext,
}: {
  question: KortsvarQuestion;
  number: number;
  total: number;
  answer: string;
  marks: number[] | undefined;
  onAnswer: (text: string) => void;
  onMarks: (marks: number[] | null) => void;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const checked = !!marks;
  const have = new Set(marks ?? []);
  const words = wordCount(answer);

  const check = () => onMarks([...coveredPoints(question, answer)].sort((a, b) => a - b));
  const toggle = (i: number) => {
    const next = new Set(have);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    onMarks([...next].sort((a, b) => a - b));
  };

  return (
    <section className="flex flex-col gap-4 rounded-md border border-border/70 bg-card/90 p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {question.section === question.group ? question.group : `${question.group} · ${question.section}`} · {question.lesson}
        </p>
        <p className="text-sm tabular-nums text-muted-foreground">
          {number}/{total}
        </p>
      </div>
      <h2 className="font-[family-name:var(--font-reading)] text-xl leading-snug">{question.question}</h2>

      <div>
        <button
          type="button"
          onClick={() => setShowTips((v) => !v)}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          aria-expanded={showTips}
        >
          <Lightbulb className="size-3.5" />
          Slik svarer du på en kortsvarsoppgave
        </button>
        {showTips ? (
          <ol className="mt-2 list-decimal space-y-1 rounded-md bg-muted/50 p-3 pl-8 text-sm">
            <li>Si kort og presist hva begrepet eller teorien går ut på.</li>
            <li>Bruk det på situasjonen eller eksempelet, og pek på de trekkene teorien gjør relevante.</li>
            <li>Konkluder, og vis hvordan svaret følger av teorien.</li>
            <li className="list-none -ml-5 text-muted-foreground">
              Noen få linjer til ett avsnitt holder. Dropp innledning, oppsummering, navn og årstall.
            </li>
          </ol>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <textarea
          value={answer}
          onChange={(e) => onAnswer(e.target.value)}
          rows={8}
          placeholder="Skriv svaret ditt her …"
          aria-label="Svaret ditt"
          className="w-full resize-y rounded-md border border-border bg-background p-3 text-[15px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        />
        <p className="text-xs tabular-nums text-muted-foreground">{words} ord</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={check} disabled={!answer.trim()}>
          <Check className="size-3.5" />
          {checked ? "Sjekk på nytt" : "Sjekk svaret"}
        </Button>
        <Button type="button" variant="outline" onClick={() => setShowAnswer((v) => !v)}>
          {showAnswer ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          {showAnswer ? "Skjul eksempelsvar" : "Vis eksempelsvar"}
        </Button>
        {answer || checked ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onAnswer("");
              onMarks(null);
              setShowAnswer(false);
            }}
          >
            <RotateCcw className="size-3.5" />
            Begynn på nytt
          </Button>
        ) : null}
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" onClick={onPrev} disabled={!onPrev} aria-label="Forrige spørsmål">
            <ChevronLeft className="size-4" />
          </Button>
          <Button type="button" variant="outline" onClick={onNext} disabled={!onNext}>
            Neste
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {checked ? (
        <div className="flex flex-col gap-2 border-t border-border/60 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">
              {have.size} av {question.points.length} nøkkelpunkter
            </p>
            <p className="text-xs text-muted-foreground">
              Sjekken ser etter sentrale ord. Trykk på et punkt for å rette den.
            </p>
          </div>
          <ul className="space-y-1.5">
            {question.points.map((p, i) => (
              <li key={p.text}>
                <button
                  type="button"
                  onClick={() => toggle(i)}
                  aria-pressed={have.has(i)}
                  className={`flex w-full items-start gap-2 rounded-md border px-3 py-2 text-left text-sm transition ${
                    have.has(i)
                      ? "border-teal-600/50 bg-teal-50 text-teal-950 dark:bg-teal-950/30 dark:text-teal-100"
                      : "border-border/70 hover:bg-muted/50"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border ${
                      have.has(i) ? "border-teal-700 bg-teal-700 text-white" : "border-muted-foreground/50"
                    }`}
                  >
                    {have.has(i) ? <Check className="size-3" /> : null}
                  </span>
                  {p.text}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {showAnswer ? (
        <div className="rounded-md border border-border/70 bg-muted/40 p-4">
          <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">Eksempelsvar</p>
          <p className="whitespace-pre-line font-[family-name:var(--font-reading)] leading-relaxed">{question.answer}</p>
        </div>
      ) : null}
    </section>
  );
}
