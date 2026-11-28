import type { ApiPart } from "./docs-model";

/**
 * The note after a part's prop table, on the props its type accepts without a row. The markdown
 * twin and the site's API reference both print it.
 *
 * The artifact holds only the count and the declaring packages of those props, so the note claims
 * nothing about where a prop lands. A part may read one, override it or drop it, and its rows and
 * its page say so.
 */

/** What the note reads of a part's artifact. */
type ForwardedPart = Pick<ApiPart, "name" | "props" | "forwardedCount" | "forwardedFrom">;

/** Names joined as a sentence lists them: `a`, `b` and `c`. */
function packageList(names: readonly string[]): string {
  const coded = names.map((name) => `\`${name}\``);
  const last = coded.at(-1) ?? "";
  return coded.length < 2 ? last : `${coded.slice(0, -1).join(", ")} and ${last}`;
}

/**
 * The note that follows a part's prop table, as inline markdown.
 *
 * @param part - The part's name, rows, inherited count and its declaring packages, from its artifact.
 * @returns The note, or `undefined` for a part that inherits no prop.
 */
export function forwardedPropsNote(part: ForwardedPart): string | undefined {
  const name = `\`${part.name}\``;
  const count = part.forwardedCount;
  if (count === 0) return undefined;
  const props = `${String(count)} ${count === 1 ? "prop" : "props"} inherited from ${packageList(part.forwardedFrom)}`;
  if (part.props.length === 0) {
    return `${name} has no props of its own. It accepts ${props}, and this page says which ones Fuse reads or overrides.`;
  }
  return `${name} also accepts ${props}, which ${count === 1 ? "has no row" : "have no rows"} here. The rows above and this page say which ones Fuse reads or overrides.`;
}
