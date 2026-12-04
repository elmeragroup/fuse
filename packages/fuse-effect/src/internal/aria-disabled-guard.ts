import * as View from "effect/ui/View";

/**
 * Cancels the activation of an element built with `aria-disabled="true"`, as React Fuse's
 * `ariaDisabledGuard` does for Item and Card rows drawn on a link or a button. A link takes no
 * native `disabled`, so the row stops its own activation. It reads the attribute when the element
 * is built, so a value chained after this call counts. On a disabled element it sets `click` and
 * `auxclick` handlers that send nothing and always prevent the default: a click or Enter neither
 * follows a link nor sends the consumer's click message, and a middle-click opens no new tab. They
 * replace any `click` or `auxclick` handler of the consumer's, as the kit's focusable disabled
 * Button replaces its click. An element without it keeps its handlers.
 *
 * @param element - The consumer's builder, such as `h.a`.
 * @returns The builder with the guard, typed as its `attr` returns it.
 */
export const guardAriaDisabled = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.a");
  const guarded = element.forward((node) =>
    node.elementAttrs["aria-disabled"] === "true"
      ? node
          .on("click", () => undefined, { preventDefault: "always" })
          .on("auxclick", () => undefined, { preventDefault: "always" })
      : node
  );
  // SAFETY: `forward` returns a copy of the same builder class and tag, which is the builder's
  // `this`, the type its `attr` returns.
  return guarded as ReturnType<B["attr"]>;
};
