import type * as Html from "effect/ui/html/Html";
import type { ToolbarItem } from "effect/ui/kit";

import { ActionBar } from "../../src/action-bar";
import type { ActionBarOptions } from "../../src/action-bar";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The bar's items are the kit Toolbar's. Oracle: the kit's own item type.
true satisfies Exactly<ActionBarOptions<"pressed", never>["items"], ReadonlyArray<ToolbarItem>>;
// @ts-expect-error -- the selection's size lives in the consumer's model, so `count` is required.
ActionBar(h, { items: [], view: (bar) => bar.root(h.div) });

// The kit's Toolbar owns each item's `disabled` and `type`, through `items` and the bar's
// `disabled`, so Clear and the buttons take no Button `props` and no `pending`, which disables.
ActionBar(h, {
  count: 1,
  items: [{ value: "delete" }],
  view: (bar) =>
    bar.root(h.div).children(
      // @ts-expect-error -- the toolbar entry, not Button's props, disables an item.
      bar.button({ element: h.button, value: "delete", props: { disabled: true } }),
      // @ts-expect-error -- the toolbar writes `type="button"` on every item.
      bar.clear({ value: "clear", props: { type: "submit" } }),
      // @ts-expect-error -- a pending Button disables itself, which the toolbar's state would not know.
      bar.button({ element: h.button, value: "delete", pending: true })
    ),
});
