import type * as Html from "effect/ui/html/Html";
import { Toggle as KitToggle } from "effect/ui/kit";
import type { ToggleElement } from "effect/ui/kit";

import { Toggle } from "../../src/toggle";

declare const h: Html.H<"pressed">;

// Toggle returns the kit's `<button>` builder, so the consumer chains on it as on the kit's.
// Oracle: the kit's own return type.
KitToggle(h, { props: { pressed: false }, onToggle: () => "pressed" }) satisfies ToggleElement<"pressed">;
Toggle(h, { props: { pressed: false }, onToggle: () => "pressed" }) satisfies ToggleElement<"pressed">;
// @ts-expect-error -- the kit requires `pressed`, and so does Toggle.
Toggle(h, { props: {} });
