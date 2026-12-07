import { Meter } from "@elmeragroup/fuse-effect/meter";

import type { PageFamily } from "../family";

/** A storage meter at 85%, past the warning level, in the page's nb-NO provider. */
export const family: PageFamily = {
  order: 1000,
  view: (h) =>
    Meter(h, {
      props: { value: 85 },
      view: (meter) =>
        meter
          .root(h.div)
          .children(
            meter.labelRow(h.div).children(meter.label(h.span).children("Lagring"), meter.valueLabel(h.span)),
            meter.track(h.div).children(meter.indicator(h.div))
          ),
    }),
};
