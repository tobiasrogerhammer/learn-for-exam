#!/usr/bin/env node
/**
 * Brings corrected flashcard text from pensum/<subject>/oving/ovingssett/*.json
 * into the study sets in Convex. Only the front and back of each card change:
 * card ids, sections, quiz and recall stay as stored, so progress on the cards
 * is kept. A set is matched by its first quiz question and its number of cards,
 * and sets where nothing differs are left alone.
 *
 *   node --experimental-strip-types scripts/update-flashcards.ts <prod|dev> <adminUserId> [--dry]
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const [target, adminId] = args.filter((a) => a !== "--dry");
if ((target !== "prod" && target !== "dev") || !adminId) {
  console.error("Bruk: node --experimental-strip-types scripts/update-flashcards.ts <prod|dev> <admin-bruker-id> [--dry]");
  process.exit(1);
}
const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PENSUM = path.resolve(FRONTEND, "../pensum");
const flags = target === "prod" ? ["--prod"] : [];

type Card = { id: string; front: string; back: string; section: string };
type Stored = {
  documentKey: string;
  subjectKey: string;
  data: { documentTitle: string; flashcards: Card[]; quiz: { question: string }[] } & Record<string, unknown>;
};
type FileSet = { flashcards: { front: string; back: string }[]; quiz: { question: string }[] };

const stored: Stored[] = execFileSync(
  "npx",
  ["convex", "data", ...flags, "studySets", "--limit", "1000", "--format", "jsonLines"],
  { cwd: FRONTEND, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"] },
)
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));

const trim = (s: string | undefined) => (s ?? "").trim();
let updatedSets = 0;
let updatedCards = 0;

for (const subject of readdirSync(PENSUM)) {
  const dir = path.join(PENSUM, subject, "oving", "ovingssett");
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  } catch {
    continue;
  }
  for (const file of files) {
    const set: FileSet = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
    const matches = stored.filter(
      (s) =>
        trim(s.data.quiz?.[0]?.question) === trim(set.quiz[0]?.question) &&
        s.data.flashcards?.length === set.flashcards.length,
    );
    if (matches.length !== 1) {
      console.log(`${subject}/${file}: ${matches.length ? "flere" : "ingen"} sett i ${target} passer, hoppet over`);
      continue;
    }
    const current = matches[0];
    const changed = set.flashcards.filter(
      (c, i) =>
        trim(c.front) !== trim(current.data.flashcards[i].front) ||
        trim(c.back) !== trim(current.data.flashcards[i].back),
    ).length;
    if (!changed) continue;
    const data = {
      ...current.data,
      flashcards: current.data.flashcards.map((card, i) => ({
        ...card,
        front: trim(set.flashcards[i].front),
        back: trim(set.flashcards[i].back),
      })),
    };
    console.log(`${current.data.documentTitle}: ${changed} kort`);
    updatedSets++;
    updatedCards += changed;
    if (dry) continue;
    const identity = JSON.stringify({ subject: `${adminId}|admin`, issuer: "admin" });
    execFileSync(
      "npx",
      [
        "convex",
        "run",
        ...flags,
        "--identity",
        identity,
        "content:saveStudySet",
        JSON.stringify({ documentKey: current.documentKey, subjectKey: current.subjectKey, data }),
      ],
      { cwd: FRONTEND, stdio: ["ignore", "ignore", "inherit"] },
    );
  }
}
console.log(`${dry ? "[tørrkjøring] " : ""}${updatedCards} kort i ${updatedSets} sett oppdatert i ${target}`);
