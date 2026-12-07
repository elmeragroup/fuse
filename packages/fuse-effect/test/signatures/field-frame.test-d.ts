import type * as Html from "effect/ui/html/Html";

import { FieldFrame } from "../../src/internal/field-frame";

declare const h: Html.H<"pressed">;

// The `own` heading's `draw` takes the body and the control's label part as functions, so a frame
// cannot point the kit's label at a control it does not name, and builds the label first.
FieldFrame(h, {
  heading: "own",
  options: { label: "Size" },
  state: {},
  view: (frame) =>
    frame.draw(
      () => frame.member(h.button),
      () => h.div
    ),
});
FieldFrame(h, {
  heading: "own",
  options: { label: "Size" },
  state: {},
  view: (frame) => {
    // @ts-expect-error -- the `own` heading needs the control's label part.
    frame.draw(() => frame.member(h.button));
    return h.div;
  },
});

// The `label` and `legend` headings draw the kit's own, so their `draw` takes the body alone.
FieldFrame(h, {
  heading: "label",
  options: { label: "Name" },
  state: {},
  view: (frame) => frame.draw(frame.control(h.input)),
});
FieldFrame(h, {
  heading: "legend",
  options: { label: "Plan" },
  state: {},
  view: (frame) => {
    // @ts-expect-error -- a legend frame draws the kit's legend, not a heading of the control's.
    frame.draw(frame.group(h.div), h.div);
    return h.div;
  },
});
