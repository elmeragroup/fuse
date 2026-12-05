import type * as Html from "effect/ui/html/Html";
import { Separator as KitSeparator } from "effect/ui/kit";
import type { SeparatorElement } from "effect/ui/kit";

import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "../../src/button-group";
import type { TagBuilder } from "../../src/internal/styled";

declare const h: Html.H<"pressed">;

// The separator returns the kit's `<div>` builder, so the consumer chains on it as on the kit's.
// Oracle: the kit's own return type.
KitSeparator(h) satisfies SeparatorElement<"pressed">;
ButtonGroupSeparator(h) satisfies SeparatorElement<"pressed">;
// @ts-expect-error -- the group's separator takes `orientation` itself, in place of the kit's `props`.
ButtonGroupSeparator(h, { props: { orientation: "vertical" } });
// The group and the text segment return the consumer's builder with its own tag.
ButtonGroup(h) satisfies TagBuilder<"pressed", never, "div">;
ButtonGroupText({ element: h.label }) satisfies TagBuilder<"pressed", never, "label">;
