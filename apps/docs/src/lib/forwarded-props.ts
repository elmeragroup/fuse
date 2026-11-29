import type { ApiPart } from "./docs-model";

/**
 * The note after a part's prop table, on the props its type accepts without a row. The markdown
 * twin and the site's API reference both print it.
 *
 * For the props without rows, the artifact holds only their count. So the note states that count and
 * nothing else: not where a prop lands, not which package declares it, and not whether the part
 * reads it.
 */

/** What the note reads of a part's artifact. */
type ForwardedPart = Pick<ApiPart, "name" | "forwardedCount">;

/**
 * The note that follows a part's prop table, as inline markdown.
 *
 * @param part - The part's name and how many props its type includes without a row.
 * @returns The note, or `undefined` for a part whose type includes no prop without a row.
 */
export function forwardedPropsNote(part: ForwardedPart): string | undefined {
  const count = part.forwardedCount;
  if (count === 0) return undefined;
  const props = count === 1 ? "1 prop without an API row" : `${String(count)} props without API rows`;
  return `\`${part.name}\`'s TypeScript type includes ${props}.`;
}
