import type * as Html from "effect/ui/html/Html";
import { Collapsible as KitCollapsible } from "effect/ui/kit";

import { Collapsible } from "../../src/collapsible";

declare const h: Html.H<"pressed">;

// Collapsible takes the kit's options and returns the kit call's own result, and its view draws
// the kit's parts as the kit documents. Oracle: the kit's own signature.
const options = {
  props: { open: true },
  onEmit: { Toggled: () => "pressed" as const, Settled: () => undefined },
  view: (parts: Parameters<Parameters<typeof KitCollapsible<"pressed", never, never>>[1]["view"]>[0]) =>
    parts
      .root(h.div)
      .children(parts.trigger(h.button).children("Details"), parts.panel(h.div)?.children("Body")),
};
Collapsible(h, options) satisfies ReturnType<typeof KitCollapsible<"pressed", never, never>>;
KitCollapsible(h, options);
// @ts-expect-error -- the kit requires `open`, and so does Collapsible.
Collapsible(h, { ...options, props: {} });
Collapsible(h, {
  ...options,
  view: (parts) => {
    // @ts-expect-error -- the kit's trigger is a `<button>`, and so is Collapsible's.
    parts.trigger(h.div);
    return h.div;
  },
});
