import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, query, type MutationCtx } from "./_generated/server";
import { categoryOf } from "./lib/category";
import { lessonPassages } from "./lib/passages";

/** Writes the search passages of a document again from its current text */
export async function refreshSearch(ctx: MutationCtx, key: string) {
  await clearSearch(ctx, key);
  const doc = await ctx.db
    .query("documents")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  if (!doc) return;
  const content = await ctx.db
    .query("documentContent")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  // Rows not yet moved to documentContent still hold their text themselves
  const markdown: string | undefined = (content?.reading ?? doc.reading)?.markdown;
  const sections: { title: string; text: string }[] = (content?.document ?? doc.document)?.sections ?? [];
  const lesson = categoryOf(doc) === "leksjon";
  for (const passage of lessonPassages(doc.title, markdown, sections)) {
    await ctx.db.insert("searchPassages", { subjectKey: doc.subjectKey, documentKey: key, lesson, ...passage });
  }
}

export async function clearSearch(ctx: MutationCtx, key: string) {
  const rows = await ctx.db
    .query("searchPassages")
    .withIndex("by_document", (q) => q.eq("documentKey", key))
    .collect();
  for (const row of rows) await ctx.db.delete(row._id);
}

/**
 * Passages in a subject that match the words you typed: lessons first, then
 * the rest, best first. `limit` passages are searched in the whole subject;
 * when as many come back, there may be more to get with a higher limit.
 */
export const subject = query({
  args: { subjectKey: v.string(), text: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, { subjectKey, text, limit }) => {
    const take = Math.min(Math.max(Math.floor(limit ?? 20), 20), 160);
    const words = text.trim().slice(0, 100);
    if (words.length < 2) return [];
    // Lessons are searched on their own, so presentations and tasks cannot crowd them out
    const lessons = await ctx.db
      .query("searchPassages")
      .withSearchIndex("search_text", (q) =>
        q.search("text", words).eq("subjectKey", subjectKey).eq("lesson", true),
      )
      .take(Math.ceil(take / 2));
    const all = await ctx.db
      .query("searchPassages")
      .withSearchIndex("search_text", (q) => q.search("text", words).eq("subjectKey", subjectKey))
      .take(take);
    const seen = new Set(lessons.map((r) => r._id));
    const rest = all.filter((r) => !seen.has(r._id));
    const rows = [...lessons, ...rest.filter((r) => r.lesson), ...rest.filter((r) => !r.lesson)];
    return rows.map((r) => ({
      documentKey: r.documentKey,
      chapter: r.chapter,
      chapterTitle: r.chapterTitle,
      text: r.text,
    }));
  },
});

/**
 * Builds the search passages for every document, a few per run, scheduling
 * the next run itself until all are done. Start it once:
 *   npx convex run search:rebuild '{"cursor": null}'
 */
export const rebuild = internalMutation({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("documents").paginate({ cursor, numItems: 3 });
    for (const doc of page.page) await refreshSearch(ctx, doc.key);
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.search.rebuild, { cursor: page.continueCursor });
    return { done: page.isDone };
  },
});
