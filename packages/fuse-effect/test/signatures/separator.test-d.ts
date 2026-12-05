import type * as Html from "effect/ui/html/Html";
import { Separator as KitSeparator } from "effect/ui/kit";
import type { SeparatorElement } from "effect/ui/kit";

import { Separator } from "../../src/separator";

declare const h: Html.H<"pressed">;

// Separator returns the kit's `<div>` builder, so the consumer chains on it as on the kit's, and
// takes the kit's `element` and `props`. Oracle: the kit's own signature.
KitSeparator(h, { props: { orientation: "vertical" } }) satisfies SeparatorElement<"pressed">;
Separator(h, { props: { orientation: "vertical" } }) satisfies SeparatorElement<"pressed">;
Separator(h, { element: h.div.class("rule") }) satisfies SeparatorElement<"pressed">;
// @ts-expect-error -- the kit has no "diagonal" orientation, and neither does Separator.
Separator(h, { props: { orientation: "diagonal" } });
