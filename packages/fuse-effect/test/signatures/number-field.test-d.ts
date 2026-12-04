import type * as Html from "effect/ui/html/Html";
import { NumberField as KitNumberField } from "effect/ui/kit";

import { NumberField } from "../../src/number-field";
import type { NumberFieldParts } from "../../src/number-field";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

type Parts = NumberFieldParts<"pressed">;
type Kit = KitParts<typeof KitNumberField>;

// The parts Fuse draws keep the kit's signatures, and the ones it leaves alone are the kit's own.
export const numberFieldPartsKeepTheKitsSignatures: [
  Same<Parts, Kit, "root">,
  Same<Parts, Kit, "group">,
  Same<Parts, Kit, "input">,
  Same<Parts, Kit, "decrement">,
  Same<Parts, Kit, "increment">,
  Same<Parts, Kit, "scrubArea">,
  Same<Parts, Kit, "scrubAreaCursor">,
] = [true, true, true, true, true, true, true];

const events = { Updated: () => "pressed" as const, Committed: () => undefined };

// A view the kit accepts compiles against the wrapper too.
KitNumberField(h, {
  props: { value: 1 },
  onEmit: events,
  view: (field) =>
    field
      .root(h.div)
      .children(
        field
          .group(h.span)
          .children(
            field.decrement({ element: h.button }),
            field.input(h.input),
            field.increment({ element: h.button, disabled: true })
          )
      ),
});
NumberField(h, {
  props: { value: 1 },
  onEmit: events,
  view: (field) =>
    field
      .root(h.div)
      .children(
        field
          .group(h.span)
          .children(
            field.decrement({ element: h.button }),
            field.input(h.input),
            field.increment({ element: h.button, disabled: true })
          )
      ),
});

// The composites take the tag React Fuse draws them with.
NumberField(h, {
  props: { value: null },
  onEmit: events,
  size: "sm",
  view: (field) =>
    field
      .group(h.div)
      .children(field.input(h.input), field.denomination(h.div).children("kWh"), field.steppers(h.div)),
});
NumberField(h, {
  props: { value: null },
  onEmit: events,
  // @ts-expect-error -- the steppers' row is a `<div>`, as in React Fuse.
  view: (field) => field.steppers(h.span),
});
NumberField(h, {
  props: { value: null },
  onEmit: events,
  // @ts-expect-error -- the field box's sizes are React Fuse's, `sm` and `default`.
  size: "lg",
  view: (field) => field.input(h.input),
});
