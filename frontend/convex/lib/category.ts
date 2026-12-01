/** What kind of document it is, shared by the app and the search index */
export type DocCategory = "leksjon" | "forelesning" | "oppgave" | "annet";

/** Best guess from the file name, e.g. "ls03-balansen" or "Oppgaver forelesning" */
export function guessCategory(title: string): DocCategory {
  const t = title.toLowerCase();
  if (/oppgave|øving|\bov\d|\bost\b|løsning|innlevering|eksamen/.test(t)) return "oppgave";
  if (/forelesning|lysark|slides/.test(t)) return "forelesning";
  if (/leksjon|\blek\b|\bls\d|kapittel|\bkap\b|lærebok|\bbok\b/.test(t)) return "leksjon";
  return "annet";
}

/** The category set by hand, or the guess from the title */
export function categoryOf(doc: { category?: string; title: string }): DocCategory {
  return (doc.category as DocCategory | undefined) ?? guessCategory(doc.title);
}
