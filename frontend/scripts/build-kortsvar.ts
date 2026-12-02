#!/usr/bin/env node
/**
 * Joins the study questions (pensum/exphil/oving/kortsvar/sporsmal.tsv) with
 * their key points and sample answers (fasit-*.json in the same folder) into
 * src/lib/kortsvar.json, which the Kortsvar page reads.
 *
 *   node --experimental-strip-types scripts/build-kortsvar.ts
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.resolve(FRONTEND, "../pensum/exphil/oving/kortsvar");
const OUT = path.join(FRONTEND, "src/lib/kortsvar.json");

/** Words almost any answer contains, so they say nothing about a key point */
const TOO_COMMON = new Set(
  "eksempel altså mot mål kun mellom form likt virke vurder person bør måle gal gale sann sant ekte art riktig forskjell ting skille forstå avhengig mest valg grad test lese feil".split(" "),
);

type Fasit ={ id: string; points: { text: string; keywords: string[] }[]; answer: string; lesson: string };

const fasit = new Map<string, Fasit>();
for (const file of readdirSync(DIR).filter((f) => /^fasit-.*\.json$/.test(f))) {
  for (const entry of JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as Fasit[]) fasit.set(entry.id, entry);
}

const questions = readFileSync(path.join(DIR, "sporsmal.tsv"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => {
    const [id, group, section, question] = line.split("\t");
    const f = fasit.get(id);
    if (!f) throw new Error(`Mangler fasit for ${id}`);
    if (!f.points?.length || !f.answer) throw new Error(`Ufullstendig fasit for ${id}`);
    return {
      id,
      group,
      section,
      question,
      lesson: f.lesson,
      points: f.points.map((p) => {
        const all = p.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
        const specific = all.filter((k) => !TOO_COMMON.has(k.replace(/[^\p{L}\p{N}\s/-]/gu, "").trim()));
        // A point about giving your own examples has only common words; keep them there
        return { text: p.text.trim(), keywords: specific.length ? specific : all };
      }),
      answer: f.answer.trim(),
    };
  });

writeFileSync(OUT, JSON.stringify(questions, null, 2) + "\n");
console.log(`${questions.length} spørsmål skrevet til src/lib/kortsvar.json`);
