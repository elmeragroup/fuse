import type * as View from "effect/ui/View";

import { withForward } from "./styled";

/**
 * Lists `ids` in the element's `aria-describedby` when it is built, after the ids the builder lists
 * then, as React Fuse lists its descriptions after the consumer's ids. `ids` is read at build too, so
 * an id pushed to it while the view draws, such as a description drawn after the element, is listed.
 * An id the builder already lists moves to its place among `ids`.
 *
 * @param element - The consumer's or the kit's builder.
 * @param ids - The ids to add, of which empty ones are skipped.
 * @returns The builder with the hook, typed as its `attr` returns it.
 */
export const describedAfter = <B extends View.PartTarget<string>>(
  element: B,
  ids: ReadonlyArray<string>
): ReturnType<B["attr"]> =>
  withForward(element, (node) => {
    const added = [...new Set(ids)].filter((id) => id !== "");
    if (added.length === 0) return {};
    const own = (node.elementAttrs["aria-describedby"] ?? "")
      .split(/\s+/u)
      .filter((token) => token !== "" && !added.includes(token));
    return { attrs: { "aria-describedby": [...own, ...added].join(" ") } };
  });
