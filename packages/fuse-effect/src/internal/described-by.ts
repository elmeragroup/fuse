import * as View from "effect/ui/View";

/**
 * Lists `ids` in the element's `aria-describedby` when it is built, after the ids the builder lists
 * then, as React Fuse lists its descriptions after the consumer's ids. `ids` is read at build too, so
 * an id pushed to it while the view draws, such as a description drawn after the element, is listed.
 * An id the builder already lists moves to its place among `ids`.
 *
 * @param element - The consumer's or the kit's builder.
 * @param ids - The ids to add, of which empty ones are skipped.
 * @returns The builder with the hook.
 */
export const describedAfter = <B extends View.PartTarget<string>>(
  element: B,
  ids: ReadonlyArray<string>
): B => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.div");
  const out = element.forward((node) => {
    const added = [...new Set(ids)].filter((id) => id !== "");
    if (added.length === 0) return node;
    const own = (node.elementAttrs["aria-describedby"] ?? "")
      .split(/\s+/u)
      .filter((token) => token !== "" && !added.includes(token));
    return node.attr("aria-describedby", [...own, ...added].join(" "));
  });
  // SAFETY: `forward` returns a copy of the same builder class and tag, which is `B`.
  return out as B;
};
