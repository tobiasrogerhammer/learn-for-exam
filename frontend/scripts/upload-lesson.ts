#!/usr/bin/env node
/**
 * Uploads one lesson to an existing subject as the admin user: the reading
 * text (Markdown with "## " chapters) and, when given, its study set JSON.
 * Keys are kept in pensum/<folder>/opplasting-<target>.json, so running it
 * again updates the same lesson instead of making a new one.
 *
 *   node --experimental-strip-types scripts/upload-lesson.ts <prod|dev> <adminUserId> <pensum-folder> <subjectKey> "<title>" <lesetekst.md> [ovingssett.json] [--dry]
 *
 * Example:
 *   node --experimental-strip-types scripts/upload-lesson.ts dev kd7… okonomi 02f5cdb4-… "11 - Produktvalg" \
 *     ../pensum/okonomi/leksjon/lesetekst/leksjon-11-produktvalg.md ../pensum/okonomi/oving/ovingssett/leksjon-11-produktvalg.json
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const [target, adminId, folder, subjectKey, title, mdFile, setFile] = args.filter((a) => a !== "--dry");
if ((target !== "prod" && target !== "dev") || !adminId || !folder || !subjectKey || !title || !mdFile) {
  console.error(
    'Bruk: node --experimental-strip-types scripts/upload-lesson.ts <prod|dev> <admin-bruker-id> <pensum-mappe> <emnenøkkel> "<tittel>" <lesetekst.md> [ovingssett.json] [--dry]',
  );
  process.exit(1);
}
const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = path.resolve(FRONTEND, `../pensum/${folder}/opplasting-${target}.json`);

type Section = { id: string; title: string; level: number; text: string };
type Manifest = { docs: Record<string, string> };
const manifest: Manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : { docs: {} };
const name = path.basename(mdFile, ".md");
const key = (manifest.docs[name] ??= randomUUID());

function run(fn: string, payload: unknown) {
  const json = JSON.stringify(payload);
  if (dry) {
    console.log(`  [tørrkjøring] ${fn} (${Math.round(json.length / 1024)} KB)`);
    return;
  }
  const identity = JSON.stringify({ subject: `${adminId}|admin`, issuer: "admin" });
  const flags = target === "prod" ? ["--prod"] : [];
  execFileSync("npx", ["convex", "run", ...flags, "--identity", identity, `content:${fn}`, json], {
    cwd: FRONTEND,
    stdio: ["ignore", "ignore", "inherit"],
  });
}

const now = () => new Date().toISOString();

/** Plain text of a Markdown lesson, one section per "## " chapter */
function sectionsFromMarkdown(md: string): Section[] {
  const plain = (s: string) =>
    s
      .replace(/^\|?\s*:?-{3,}.*$/gm, "")
      .replace(/\|/g, " ")
      .replace(/^#{3,}\s*/gm, "")
      .replace(/^>\s?/gm, "")
      .replace(/\*\*|__|\*/g, "")
      .replace(/^\s*[-*]\s+/gm, "")
      .replace(/[ \t]+/g, " ")
      .trim();
  const sections = md
    .split(/^## +/m)
    .slice(1)
    .map((part, i) => {
      const nl = part.indexOf("\n");
      return { id: `section-${i}`, title: part.slice(0, nl).trim(), level: 1, text: plain(part.slice(nl + 1)) };
    });
  return sections.length ? sections : [{ id: "section-0", title, level: 1, text: plain(md) }];
}

/** The study set JSON from pensum, in the shape the app stores (see toStudySet in src/lib/study.ts) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function studySet(raw: Record<string, any>) {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  /* eslint-disable @typescript-eslint/no-explicit-any */
  return {
    documentId: key,
    subjectId: subjectKey,
    documentTitle: title,
    generatedAt: now(),
    source: "import",
    model: null,
    summary: s(raw.summary),
    flashcards: (raw.flashcards ?? []).map((c: any, i: number) => ({
      id: `${key}:fc:${i}`,
      front: s(c.front),
      back: s(c.back),
      section: s(c.section),
    })),
    quiz: (raw.quiz ?? []).map((q: any, i: number) => ({
      id: `${key}:quiz:${i}`,
      question: s(q.question),
      options: q.options.map(s),
      answerIndex: Number(q.answer_index ?? q.answerIndex),
      explanation: s(q.explanation),
      section: s(q.section),
    })),
    recall: (raw.recall ?? []).map((r: any, i: number) => ({
      id: `${key}:recall:${i}`,
      prompt: s(r.prompt),
      keyPoints: (r.key_points ?? r.keyPoints ?? []).map(s),
      section: s(r.section),
    })),
  };
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

const md = readFileSync(mdFile, "utf8");
const sections = sectionsFromMarkdown(md);
const rawText = sections.map((x) => `${x.title}\n\n${x.text}`).join("\n\n");
const createdAt = now();
console.log(`${title} (${target}, ${sections.length} kapitler)`);
run("saveDocument", {
  key,
  subjectKey,
  category: "leksjon",
  title,
  sourceType: "txt",
  createdAt,
  sectionCount: sections.length,
  charCount: rawText.length,
  speakingRate: 1,
  document: { id: key, title, sourceType: "txt", createdAt, sections, rawText },
});
run("setReading", { key, reading: { markdown: md, files: [path.basename(mdFile)], updatedAt: now() } });
if (setFile) {
  run("saveStudySet", { documentKey: key, subjectKey, data: studySet(JSON.parse(readFileSync(setFile, "utf8"))) });
  console.log("  med øvingssett");
}
if (!dry) writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log("Ferdig");
