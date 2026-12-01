import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, query, type MutationCtx } from "./_generated/server";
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
  for (const passage of lessonPassages(doc.title, markdown, sections)) {
    await ctx.db.insert("searchPassages", { subjectKey: doc.subjectKey, documentKey: key, ...passage });
  }
}

export async function clearSearch(ctx: MutationCtx, key: string) {
  const rows = await ctx.db
    .query("searchPassages")
    .withIndex("by_document", (q) => q.eq("documentKey", key))
    .collect();
  for (const row of rows) await ctx.db.delete(row._id);
}

/** Passages in a subject that match the words you typed, best first */
export const subject = query({
  args: { subjectKey: v.string(), text: v.string() },
  handler: async (ctx, { subjectKey, text }) => {
    const words = text.trim().slice(0, 100);
    if (words.length < 2) return [];
    const rows = await ctx.db
      .query("searchPassages")
      .withSearchIndex("search_text", (q) => q.search("text", words).eq("subjectKey", subjectKey))
      .take(20);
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
