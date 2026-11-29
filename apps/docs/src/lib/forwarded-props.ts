import type { ApiPart } from "./docs-model";

/**
 * The note after a part's prop table, on the props its type accepts without a row. The markdown
 * twin and the site's API reference both print it.
 *
 * For the props without rows, the artifact holds only their count. So the note states that count and
 * nothing else: not where a prop lands, not which package declares it, and not whether the part
 * reads it.
 *
 * The note does not name the part. Its heading does, and the docs search reads a section's text to
 * tell a part that documents a topic from one whose name only holds the words, so a part's name in
 * every section would count as text about it.
 */

/** What the note reads of a part's artifact. */
type ForwardedPart = Pick<ApiPart, "forwardedCount">;

/**
 * The note that follows a part's prop table, as inline markdown.
 *
 * @param part - How many props the part's type includes without a row.
 * @returns The note, or `undefined` for a part whose type includes no prop without a row.
 */
export function forwardedPropsNote(part: ForwardedPart): string | undefined {
  const count = part.forwardedCount;
  if (count === 0) return undefined;
  const props = count === 1 ? "1 prop without an API row" : `${String(count)} props without API rows`;
  return `Its TypeScript type includes ${props}.`;
}
