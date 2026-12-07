import type * as Html from "effect/ui/html/Html";
import { Toolbar as KitToolbar } from "effect/ui/kit";

import { Toolbar } from "../../src/toolbar";

declare const h: Html.H<"pressed">;

// Toolbar takes the kit's options and returns the kit call's own result, and its view draws the
// kit's parts with the kit's tags. Oracle: the kit's own signature.
const options = {
  props: { items: [{ value: "bold" }, { value: "help" }] },
  view: (toolbar: Parameters<Parameters<typeof KitToolbar<"pressed", never, never>>[1]["view"]>[0]) =>
    toolbar
      .root(h.div)
      .children(
        toolbar.button({ element: h.button, value: "bold" }),
        toolbar.separator(h.div),
        toolbar.link({ element: h.a, value: "help" })
      ),
};
Toolbar(h, options) satisfies ReturnType<typeof KitToolbar<"pressed", never, never>>;
KitToolbar(h, options);
// @ts-expect-error -- the kit requires `items`, and so does Toolbar.
Toolbar(h, { ...options, props: {} });
Toolbar(h, {
  ...options,
  view: (toolbar) => {
    // @ts-expect-error -- the kit's button part takes a `<button>`, and so does Toolbar's.
    toolbar.button({ element: h.div, value: "bold" });
    return h.div;
  },
});
