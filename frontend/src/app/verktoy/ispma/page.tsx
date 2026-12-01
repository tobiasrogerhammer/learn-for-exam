"use client";

import { useMemo, useState } from "react";
import { Check, Eye, EyeOff, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ISPMA, ROLE_LABEL, type IspmaActivity, type IspmaColumn, type IspmaRole } from "@/lib/ispma";
import { checkWritten } from "@/lib/stage-gate";
import { shuffle } from "@/lib/study";

type Mode = "place" | "role" | "write";

const TOTAL = ISPMA.reduce((n, c) => n + c.points.length, 0);

/** ISPMA framework practice for PMF, shown in the subject's Øvinger tab */
export default function IspmaPage() {
  const [mode, setMode] = useState<Mode>("place");
  return (
    <main className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-reading)] text-2xl">ISPMA-rammeverket</h1>
          <p className="text-sm text-muted-foreground">
            Sju kolonner og {TOTAL} aktiviteter, slik rammeverket er beskrevet i leksjon 8 til 11.
          </p>
        </div>
        <div className="flex overflow-hidden rounded-md border border-border/70 text-sm" role="group" aria-label="Øvingstype">
          {(
            [
              ["place", "Plasser aktivitetene"],
              ["role", "Produktsjefens rolle"],
              ["write", "Skriv selv (vanskelig)"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className={`border-l border-border/70 px-3 py-1.5 first:border-l-0 ${
                mode === id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted/70"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {mode === "place" ? <PlaceMode /> : mode === "role" ? <RoleMode /> : <WriteMode />}
    </main>
  );
}

function roleStyle(role: IspmaRole) {
  return role === "core" ? "bg-sky-100 text-sky-950 border-sky-300" : "bg-muted/80 text-foreground border-border/70";
}

/** How the product manager takes part in a column, as the lessons put it */
function columnRole(column: IspmaColumn) {
  if (column.number === 1) return "Deltar, men markeds- og produktanalyse er kjerne";
  if (column.number <= 3) return "Kjerne";
  return "Orkestrerer";
}

function ColumnHeader({ column }: { column: IspmaColumn }) {
  return (
    <div className="mb-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-800">Kolonne {column.number}</p>
      <p className="font-medium leading-snug">{column.title}</p>
      <p className="text-xs text-muted-foreground">{column.english}</p>
    </div>
  );
}

function ActivityChip({ activity }: { activity: IspmaActivity }) {
  return (
    <li className={`rounded-sm border px-2 py-1 text-[13px] leading-snug ${roleStyle(activity.role)}`}>
      {activity.text}
      <span className="block text-[11px] opacity-70">{activity.english}</span>
    </li>
  );
}

type Card = { columnId: string; activity: IspmaActivity };

function allCards(): Card[] {
  return shuffle(ISPMA.flatMap((c) => c.points.map((activity) => ({ columnId: c.id, activity }))));
}

/** One activity at a time, click the column it belongs to */
function PlaceMode() {
  const [show, setShow] = useState<"name" | "description">("name");
  // Shuffled when you press start, so the server and browser render the same page
  const [deck, setDeck] = useState<Card[] | null>(null);
  const [placed, setPlaced] = useState<Record<string, IspmaActivity[]>>({});
  const [wrongColumn, setWrongColumn] = useState<string | null>(null);
  const [triesOnCard, setTriesOnCard] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [firstTry, setFirstTry] = useState(0);

  const card = deck?.[0];
  const done = !!deck && !card;

  const place = (columnId: string) => {
    if (!card) return;
    if (columnId === card.columnId) {
      setPlaced((p) => ({ ...p, [columnId]: [...(p[columnId] ?? []), card.activity] }));
      if (triesOnCard === 0) setFirstTry((n) => n + 1);
      setDeck((d) => d?.slice(1) ?? null);
      setTriesOnCard(0);
      setWrongColumn(null);
    } else {
      setMistakes((m) => m + 1);
      setTriesOnCard((t) => t + 1);
      setWrongColumn(columnId);
      window.setTimeout(() => setWrongColumn((w) => (w === columnId ? null : w)), 600);
    }
  };

  const restart = () => {
    setDeck(allCards());
    setPlaced({});
    setMistakes(0);
    setFirstTry(0);
    setTriesOnCard(0);
  };

  return (
    <>
      <div className="sticky top-0 z-10 rounded-md border border-primary/40 bg-background/95 p-4 shadow-sm backdrop-blur">
        {!deck ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">
                Du får {TOTAL} aktiviteter, én om gangen. Plasser hver av dem i riktig kolonne.
              </p>
              <div className="flex overflow-hidden self-start rounded-md border border-border/70 text-sm" role="group" aria-label="Hva kortene viser">
                {(
                  [
                    ["name", "Vis navnet"],
                    ["description", "Vis beskrivelsen (vanskeligere)"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={show === id}
                    onClick={() => setShow(id)}
                    className={`border-l border-border/70 px-3 py-1 first:border-l-0 ${
                      show === id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/70"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <Button type="button" onClick={restart}>
              Start
            </Button>
          </div>
        ) : done ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-[family-name:var(--font-reading)] text-xl">
              Ferdig! {firstTry} av {TOTAL} riktig på første forsøk, {mistakes} feil.
            </p>
            <Button type="button" variant="outline" onClick={() => setDeck(null)}>
              <RotateCcw className="size-3.5" />
              Prøv igjen
            </Button>
          </div>
        ) : card ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Hvilken kolonne hører dette hjemme i?
              </p>
              {show === "name" ? (
                <p className="mt-1 font-[family-name:var(--font-reading)] text-xl leading-snug">
                  {card.activity.text}{" "}
                  <span className="text-base text-muted-foreground">({card.activity.english})</span>
                </p>
              ) : (
                <p className="mt-1 font-[family-name:var(--font-reading)] text-xl leading-snug">{card.activity.description}</p>
              )}
              {triesOnCard >= 2 ? (
                <p className="mt-1 text-xs text-muted-foreground">Riktig kolonne er markert med en ring.</p>
              ) : null}
            </div>
            <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
              {TOTAL - deck.length}/{TOTAL} plassert · {mistakes} feil
            </p>
          </div>
        ) : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {ISPMA.map((column) => {
          const hint = !done && triesOnCard >= 2 && card?.columnId === column.id;
          return (
            <button
              key={column.id}
              type="button"
              onClick={() => place(column.id)}
              disabled={!card}
              className={`flex min-h-48 flex-col rounded-md border border-border/70 bg-card/90 p-3 text-left text-sm shadow-sm transition hover:border-primary/60 ${
                wrongColumn === column.id ? "!border-destructive !bg-destructive/10" : ""
              } ${hint ? "ring-2 ring-primary ring-offset-2" : ""}`}
            >
              <ColumnHeader column={column} />
              <ul className="space-y-1">
                {/* In the framework's order, not the order you placed them */}
                {column.points.filter((p) => placed[column.id]?.includes(p)).map((activity) => (
                  <ActivityChip key={activity.text} activity={activity} />
                ))}
              </ul>
            </button>
          );
        })}
      </div>
      <Legend />
    </>
  );
}

function Legend() {
  return (
    <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-sky-300 bg-sky-100" /> Kjerne (blå i figuren)
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-border/70 bg-muted/80" /> Deltar (kolonne 1) eller orkestrerer (kolonne 4 til 7)
      </span>
    </p>
  );
}

const ROLES: IspmaRole[] = ["core", "participation", "orchestration"];

const ROLE_HELP: Record<IspmaRole, string> = {
  core: "Produktsjefen gjør det selv",
  participation: "Produktsjefen kommer med innspill",
  orchestration: "Produktsjefen styrer og påvirker andre",
};

/** One activity at a time: is it core, participation or orchestration? */
function RoleMode() {
  const [deck, setDeck] = useState<Card[] | null>(null);
  const [answer, setAnswer] = useState<IspmaRole | null>(null);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState<Card[]>([]);

  const card = deck?.[0];
  const done = !!deck && !card;
  const column = card ? ISPMA.find((c) => c.id === card.columnId) : undefined;

  const choose = (role: IspmaRole) => {
    if (!card || answer) return;
    setAnswer(role);
    if (role === card.activity.role) setRight((n) => n + 1);
    else setWrong((w) => [...w, card]);
  };

  const next = () => {
    setAnswer(null);
    setDeck((d) => d?.slice(1) ?? null);
  };

  const restart = () => {
    setDeck(allCards());
    setAnswer(null);
    setRight(0);
    setWrong([]);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-md border border-primary/40 bg-background/95 p-4 shadow-sm">
        {!deck ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Er produktsjefen ansvarlig (kjerne), deltar med innspill, eller orkestrerer andre? Du får alle {TOTAL} aktivitetene.
            </p>
            <Button type="button" onClick={restart}>
              Start
            </Button>
          </div>
        ) : done ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-[family-name:var(--font-reading)] text-xl">
                Ferdig! {right} av {TOTAL} riktige.
              </p>
              <Button type="button" variant="outline" onClick={restart}>
                <RotateCcw className="size-3.5" />
                Prøv igjen
              </Button>
            </div>
            {wrong.length ? (
              <ul className="space-y-1 text-sm">
                {wrong.map((c) => (
                  <li key={c.activity.text}>
                    <span className="font-medium">{c.activity.text}</span>
                    <span className="text-muted-foreground"> er {ROLE_LABEL[c.activity.role].toLowerCase()}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : card && column ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Kolonne {column.number} · {column.title}
                </p>
                <p className="mt-1 font-[family-name:var(--font-reading)] text-xl leading-snug">
                  {card.activity.text}{" "}
                  <span className="text-base text-muted-foreground">({card.activity.english})</span>
                </p>
              </div>
              <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
                {TOTAL - deck.length + 1}/{TOTAL} · {right} riktige
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {ROLES.map((role) => {
                const isRight = answer && role === card.activity.role;
                const isWrong = answer === role && role !== card.activity.role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => choose(role)}
                    disabled={!!answer}
                    className={`rounded-md border p-3 text-left transition ${
                      isRight
                        ? "border-teal-600 bg-teal-50"
                        : isWrong
                          ? "border-destructive bg-destructive/10"
                          : "border-border/70 hover:border-primary/60 hover:bg-muted/50"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      {isRight ? <Check className="size-4 text-teal-700" /> : null}
                      {isWrong ? <X className="size-4 text-destructive" /> : null}
                      {ROLE_LABEL[role]}
                    </span>
                    <span className="text-xs text-muted-foreground">{ROLE_HELP[role]}</span>
                  </button>
                );
              })}
            </div>
            {answer ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">{columnRole(column)} i denne kolonnen.</p>
                <Button type="button" onClick={next} autoFocus>
                  Neste
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Write the activities of each column yourself */
function WriteMode() {
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [checked, setChecked] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const results = useMemo(
    () => Object.fromEntries(ISPMA.map((column) => [column.id, checkWritten(column, answers[column.id] ?? [])])),
    [answers],
  );
  const totalFound = ISPMA.reduce((n, c) => n + results[c.id].found.size, 0);

  const setLine = (columnId: string, i: number, value: string) => {
    setAnswers((a) => {
      const lines = [...(a[columnId] ?? [])];
      lines[i] = value;
      return { ...a, [columnId]: lines };
    });
    setChecked(false);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border/70 bg-card/80 p-4 shadow-sm">
        <p className="text-sm text-muted-foreground">
          Skriv aktivitetene i hver kolonne. Antall felt viser hvor mange det er.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {checked ? (
            <span className="text-sm font-medium tabular-nums">
              {totalFound} av {TOTAL} riktige
            </span>
          ) : null}
          <Button type="button" variant="outline" onClick={() => setShowKey((v) => !v)}>
            {showKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            {showKey ? "Skjul fasit" : "Vis fasit"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setAnswers({});
              setChecked(false);
              setShowKey(false);
            }}
          >
            <RotateCcw className="size-3.5" />
            Tøm
          </Button>
          <Button type="button" onClick={() => setChecked(true)}>
            <Check className="size-3.5" />
            Sjekk svarene
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Et svar godkjennes når det inneholder et sentralt ord fra navnet, på norsk eller engelsk, for
        eksempel «portefølje» eller «roadmap». Sjekk fasit hvis du mener du har rett selv om det ikke
        blir godkjent.
      </p>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {ISPMA.map((column) => {
          const n = column.points.length;
          const { results: lines, found } = results[column.id];
          return (
            <section key={column.id} className="rounded-md border border-border/70 bg-card/90 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <ColumnHeader column={column} />
                {checked ? (
                  <span
                    className={`rounded-sm px-1.5 py-0.5 text-xs tabular-nums ${
                      found.size >= n ? "bg-teal-100 text-teal-900" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {found.size}/{n}
                  </span>
                ) : null}
              </div>
              <div className="space-y-1.5">
                {Array.from({ length: n }, (_, i) => {
                  const result = lines[i];
                  const value = answers[column.id]?.[i] ?? "";
                  const ok = checked && value.trim() && result?.match !== null;
                  const bad = checked && value.trim() && result?.match === null;
                  return (
                    <div key={i} className="relative">
                      <input
                        value={value}
                        onChange={(e) => setLine(column.id, i, e.target.value)}
                        placeholder={`Aktivitet ${i + 1}`}
                        className={`h-8 w-full rounded-md border bg-background px-2.5 pr-7 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
                          ok ? "border-teal-600" : bad ? "border-destructive" : "border-border"
                        }`}
                      />
                      {ok ? <Check className="absolute right-2 top-2 size-4 text-teal-700" /> : null}
                      {bad ? <X className="absolute right-2 top-2 size-4 text-destructive" /> : null}
                    </div>
                  );
                })}
              </div>
              {showKey ? (
                <ul className="mt-2 space-y-0.5 border-t border-border/60 pt-2 text-xs">
                  {column.points.map((p, i) => (
                    <li key={p.text} className={found.has(i) ? "text-teal-800" : "text-muted-foreground"}>
                      {found.has(i) ? "✓ " : "• "}
                      {p.text} ({p.english})
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })}
      </div>
    </>
  );
}
