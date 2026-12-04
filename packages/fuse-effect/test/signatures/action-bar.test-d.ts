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
