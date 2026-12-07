import type * as Html from "effect/ui/html/Html";
import { Meter as KitMeter } from "effect/ui/kit";

import { Meter } from "../../src/meter";
import type { MeterParts } from "../../src/meter";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

type Parts = MeterParts<"pressed">;
type Kit = KitParts<typeof KitMeter>;

// The parts Fuse draws keep the kit's signatures, and the ones it leaves alone are the kit's own.
export const meterPartsKeepTheKitsSignatures: [
  Same<Parts, Kit, "root">,
  Same<Parts, Kit, "label">,
  Same<Parts, Kit, "value">,
  Same<Parts, Kit, "track">,
  Same<Parts, Kit, "indicator">,
  Same<Parts, Kit, "percentage">,
  Same<Parts, Kit, "valueText">,
] = [true, true, true, true, true, true, true];

// A view the kit accepts compiles against the wrapper too.
KitMeter(h, {
  props: { value: 12, max: 16 },
  view: (meter) =>
    meter
      .root(h.div)
      .children(
        meter.label(h.span),
        meter.value(h.span),
        meter.track(h.div).children(meter.indicator(h.div))
      ),
});
Meter(h, {
  props: { value: 12, max: 16 },
  view: (meter) =>
    meter
      .root(h.div)
      .children(
        meter.label(h.span),
        meter.value(h.span),
        meter.track(h.div).children(meter.indicator(h.div))
      ),
});

// The label row's composites take the tags React Fuse draws them with.
Meter(h, {
  props: { value: 12 },
  mode: "inverted",
  view: (meter) => meter.labelRow(h.div).children(meter.valueLabel(h.span, "12 of 16 GB")),
});
Meter(h, {
  props: { value: 12 },
  // @ts-expect-error -- the value label is a `<span>`, as in React Fuse.
  view: (meter) => meter.valueLabel(h.div),
});
Meter(h, {
  props: { value: 12 },
  // @ts-expect-error -- the modes are React Fuse's.
  mode: "loud",
  view: (meter) => meter.root(h.div),
});
