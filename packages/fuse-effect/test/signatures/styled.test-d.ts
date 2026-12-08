import type * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import type { Calendar as KitCalendar } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { removeAttrs, styled, withForward } from "../../src/internal/styled";
import type { attributed, guardAriaDisabled, TagBuilder } from "../../src/internal/styled";
import type { Exactly, KitParts } from "./same-signature";

// Unit under test: the builder bridge's types. Oracle: the kit's own part signature,
// `<B extends View.PartTarget<Tag>>(builder: B) => ReturnType<B["attr"]>`, which each helper keeps,
// and the kit's keyed parts, which take what the helpers return.

declare const h: Html.H<"pressed">;

// A callable root comes back as its chain type, as a kit part returns it.
export const callableRoot: Exactly<
  ReturnType<typeof styled<typeof h.div>>,
  TagBuilder<"pressed", never, "div">
> = true;

// A bare builder comes back as itself.
declare const bare: View.ElementBuilder<"pressed", never, Html.EventsOf<"div">, HTMLDivElement, "div">;
export const bareBuilder: Exactly<ReturnType<typeof styled<typeof bare>>, typeof bare> = true;

// A builder's requirements and messages stay the consumer's own through every helper.
declare const needing: TagBuilder<"pressed", "Store", "div">;
export const requirementsKept: [
  Exactly<ReturnType<typeof styled<typeof needing>>, typeof needing>,
  Exactly<ReturnType<typeof attributed<typeof needing>>, typeof needing>,
  Exactly<ReturnType<typeof removeAttrs<typeof needing>>, typeof needing>,
  Exactly<ReturnType<typeof withForward<typeof needing>>, typeof needing>,
  Exactly<ReturnType<typeof guardAriaDisabled<typeof needing>>, typeof needing>,
] = [true, true, true, true, true];

// A keyed kit part takes a styled builder, concrete or generic, with no cast.
type Month = KitParts<typeof KitCalendar>["months"][number];
declare const month: Month;
declare const date: DateTime.DateTime;
month.cell({ element: styled(h.td.key("2026-10-14"), "p-0", {}, { defaultSlot: "calendar-cell" }), date });
export const keyedCell = <
  B extends View.PartTarget<"td"> & { readonly key: (key: string) => View.PartTarget<"td"> },
>(
  element: B
) =>
  month.cell({
    element: removeAttrs(
      withForward(styled(element, "p-0"), () => ({})),
      ["role"]
    ),
    date,
  });
// @ts-expect-error -- the kit's cell takes a `<td>`, and a styled `<div>` stays a `<div>`.
month.cell({ element: styled(h.div, "p-0"), date });

// A forward hook adds no message and no requirement.
declare const icon: View.Element<never>;
declare const pressable: View.Element<"pressed">;
declare const needsStore: View.Element<never, "Store">;
withForward(h.div, () => ({ append: [icon, "text"] }));
// @ts-expect-error -- a node that sends a message would add to the consumer's messages.
withForward(h.div, () => ({ append: [pressable] }));
// @ts-expect-error -- a node with requirements would add to the consumer's requirements.
withForward(h.div, () => ({ append: [needsStore] }));
// @ts-expect-error -- the hook returns a change, not a replacement element.
withForward(h.div, () => h.span);

// Attributes are strings: removing one goes through `removeAttrs`, not `undefined`.
// @ts-expect-error -- `undefined` would delete the attribute.
styled(h.div, "p-0", { role: undefined });
// @ts-expect-error -- a default slot is a string.
styled(h.div, "p-0", {}, { defaultSlot: 1 });
